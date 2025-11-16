/**
 * 飞书多维表格剪藏工具 - Background Script
 * 处理后台逻辑和飞书API调用
 */

class FeishuClipper {
  constructor() {
    this.token = null;
    this.tokenExpiresAt = 0;
    this.config = {
      appToken: '',
      tableId: '',
      appId: '',
      appSecret: '',
      fieldMappings: {
        content: '内容',
        title: '标题',
        url: '网址',
        timestamp: '创建时间'
      }
    };

    this.init();
  }

  init() {
    this.loadConfig();
    this.createContextMenu();
    this.setupMessageListener();
    console.log('[Feishu Clipper] Background script initialized');
  }

  /**
   * 加载配置
   */
  async loadConfig() {
    try {
      const result = await chrome.storage.sync.get(['feishuConfig']);
      if (result.feishuConfig) {
        this.config = { ...this.config, ...result.feishuConfig };
      }
    } catch (error) {
      console.error('[Feishu Clipper] 加载配置失败:', error);
    }
  }

  /**
   * 创建右键菜单
   */
  createContextMenu() {
    chrome.contextMenus.create({
      id: 'feishu-clipper',
      title: '保存到飞书多维表格',
      contexts: ['selection'],
      documentUrlPatterns: ['*://*/*']
    });

    chrome.contextMenus.onClicked.addListener((info, tab) => {
      if (info.menuItemId === 'feishu-clipper' && info.selectionText) {
        this.handleContextMenu(info, tab);
      }
    });
  }

  /**
   * 处理右键菜单点击
   */
  async handleContextMenu(info, tab) {
    const data = {
      content: info.selectionText,
      title: tab.title,
      url: info.pageUrl || tab.url,
      timestamp: Date.now()
    };

    await this.handleSaveToFeishu(data, tab);
  }

  /**
   * 设置消息监听器
   */
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      // 处理异步请求
      (async () => {
        try {
          let response = { success: false, error: '未知操作' };

          switch (request.action) {
            case 'saveToFeishu':
              response = await this.handleSaveToFeishu(request.data, sender.tab);
              break;

            case 'testConnection':
              response = await this.testConnection();
              break;

            case 'getConfig':
              response = { success: true, data: this.config };
              break;

            case 'updateConfig':
              this.config = { ...this.config, ...request.data };
              await chrome.storage.sync.set({ feishuConfig: this.config });
              response = { success: true };
              break;

            case 'getToken':
              response = await this.getAccessToken();
              break;
          }

          sendResponse(response);
        } catch (error) {
          console.error('[Feishu Clipper] 处理消息失败:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();

      return true; // 保持通道开放以进行异步响应
    });
  }

  /**
   * 处理保存到飞书的逻辑
   */
  async handleSaveToFeishu(data, tab) {
    try {
      // 验证配置
      if (!this.config.appToken || !this.config.tableId) {
        return {
          success: false,
          error: '请先配置飞书多维表格参数'
        };
      }

      // 获取访问令牌
      const tokenResult = await this.getAccessToken();
      if (!tokenResult.success) {
        return tokenResult;
      }

      const token = tokenResult.token;

      // 准备数据
      const record = this.prepareRecord(data);

      // 调用API
      const result = await this.createRecord(token, record);

      if (result.success) {
        // 发送桌面通知
        this.showNotification('保存成功', '文本已保存到飞书多维表格');
        return { success: true, data: result.data };
      } else {
        this.showNotification('保存失败', result.error);
        return { success: false, error: result.error };
      }
    } catch (error) {
      console.error('[Feishu Clipper] 保存失败:', error);
      this.showNotification('保存失败', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * 准备记录数据
   */
  prepareRecord(data) {
    const fields = {};

    // 根据配置映射字段
    const mappings = this.config.fieldMappings;

    // 处理每个字段
    if (mappings.title && data.title) {
      fields[mappings.title] = this.formatFieldValue(data.title, 'text');
    }

    if (mappings.content && data.content) {
      fields[mappings.content] = this.formatFieldValue(data.content, 'text');
    }

    if (mappings.url && data.url) {
      fields[mappings.url] = this.formatFieldValue(data.url, 'text');
    }

    if (mappings.timestamp) {
      fields[mappings.timestamp] = this.formatFieldValue(data.timestamp || Date.now(), 'date');
    }

    return { fields };
  }

  /**
   * 格式化字段值
   * 兼容多种字段类型（文本、日期、数字）
   */
  formatFieldValue(value, type) {
    if (value === null || value === undefined) {
      return '';
    }

    switch (type) {
      case 'text':
        return String(value).substring(0, 50000);
      case 'number':
        return Number(value) || 0;
      case 'date':
        // 日期字段接受ISO字符串格式，兼容性更好
        if (typeof value === 'number') {
          return new Date(value).toISOString();
        } else if (typeof value === 'string') {
          return value;
        } else {
          return new Date().toISOString();
        }
      case 'url':
        return String(value).substring(0, 1000);
      default:
        return String(value);
    }
  }

  /**
   * 获取访问令牌
   */
  async getAccessToken() {
    try {
      // 检查令牌是否有效
      if (this.token && Date.now() < this.tokenExpiresAt - 60000) {
        return { success: true, token: this.token };
      }

      // 检查是否配置了自建应用
      if (this.config.appId && this.config.appSecret) {
        return await this.getTenantAccessToken();
      } else {
        // 使用个人访问令牌（手动配置）
        if (!this.config.personalToken) {
          return {
            success: false,
            error: '未配置访问令牌，请在设置中配置'
          };
        }
        this.token = this.config.personalToken;
        // 个人访问令牌有效期25年
        this.tokenExpiresAt = Date.now() + 25 * 365 * 24 * 60 * 60 * 1000;
        return { success: true, token: this.token };
      }
    } catch (error) {
      console.error('[Feishu Clipper] 获取令牌失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 获取租户访问令牌（企业自建应用）
   */
  async getTenantAccessToken() {
    try {
      const response = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          app_id: this.config.appId,
          app_secret: this.config.appSecret
        })
      });

      const result = await response.json();

      if (result.code !== 0) {
        throw new Error(result.msg || '获取令牌失败');
      }

      this.token = result.tenant_access_token;
      this.tokenExpiresAt = Date.now() + result.expire * 1000;

      return { success: true, token: this.token };
    } catch (error) {
      console.error('[Feishu Clipper] 获取租户令牌失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 创建记录
   */
  async createRecord(token, record) {
    try {
      const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${this.config.appToken}/tables/${this.config.tableId}/records`;

      console.log('[Feishu Clipper] 创建记录:', {
        url,
        record: record,
        config: this.config
      });

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(record)
      });

      const result = await response.json();

      console.log('[Feishu Clipper] API响应:', result);

      if (result.code !== 0) {
        throw new Error(result.msg || `保存失败 (Code: ${result.code})`);
      }

      return { success: true, data: result.data };
    } catch (error) {
      console.error('[Feishu Clipper] 创建记录失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 测试连接
   */
  async testConnection() {
    try {
      // 验证配置
      if (!this.config.appToken || !this.config.tableId) {
        return { success: false, error: '请配置appToken和tableId' };
      }

      // 获取令牌
      const tokenResult = await this.getAccessToken();
      if (!tokenResult.success) {
        return tokenResult;
      }

      // 尝试查询表格信息
      const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${this.config.appToken}/tables/${this.config.tableId}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${tokenResult.token}`,
          'Content-Type': 'application/json',
        }
      });

      const result = await response.json();

      if (result.code === 0) {
        return {
          success: true,
          data: {
            table: result.data,
            config: this.config
          }
        };
      } else {
        return { success: false, error: result.msg || '连接失败' };
      }
    } catch (error) {
      console.error('[Feishu Clipper] 测试连接失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 显示通知
   */
  showNotification(title, message, type = 'basic') {
    try {
      chrome.notifications.create({
        type: type,
        iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
        title: title,
        message: message
      });
    } catch (error) {
      console.warn('[Feishu Clipper] 显示通知失败:', error);
    }
  }
}

// 初始化
const feishuClipper = new FeishuClipper();
