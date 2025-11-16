/**
 * 飞书多维表格剪藏工具 - Options Script
 * 处理设置页面的逻辑
 */

class OptionsController {
  constructor() {
    this.config = {
      appToken: '',
      tableId: '',
      fieldMappings: {
        content: '内容',
        title: '标题',
        url: '网址',
        timestamp: '创建时间',
        note: '备注'
      },
      authMethod: 'personal', // 'personal' or 'app'
      personalToken: '',
      appId: '',
      appSecret: '',
      settings: {
        autoClosePopup: true,
        showSelectionToolbar: true,
        enableNotifications: true
      }
    };
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.loadConfig();
    console.log('[Feishu Clipper] Options initialized');
  }

  setupEventListeners() {
    // 认证方式切换
    document.getElementById('authMethodToggle').addEventListener('click', () => {
      this.toggleAuthMethod();
    });

    // 保存设置
    document.getElementById('saveBtn').addEventListener('click', () => {
      this.saveConfig();
    });

    // 保存字段映射
    document.getElementById('saveFieldMappings').addEventListener('click', () => {
      this.saveFieldMappings();
    });

    // 输入框自动保存（延迟）
    const inputs = [
      'personalToken',
      'appId',
      'appSecret',
      'appToken',
      'tableId'
    ];

    inputs.forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('input', () => {
          this.delayAutoSave();
        });
      }
    });

    // 字段映射输入框
    const fieldInputs = [
      'contentField',
      'titleField',
      'urlField',
      'timeField',
      'noteField'
    ];

    fieldInputs.forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('input', () => {
          this.delayAutoSave();
        });
      }
    });

    // 设置选项
    const settings = [
      'autoClosePopup',
      'showSelectionToolbar',
      'enableNotifications'
    ];

    settings.forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('change', () => {
          this.delayAutoSave();
        });
      }
    });
  }

  // 自动保存计时器
  autoSaveTimer = null;

  delayAutoSave() {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }
    this.autoSaveTimer = setTimeout(() => {
      this.autoSave();
    }, 1000);
  }

  async autoSave() {
    try {
      const config = this.getConfigFromForm();
      await chrome.storage.sync.set({ feishuConfig: config });
      this.showMessage('已自动保存', 'info');
    } catch (error) {
      console.warn('[Feishu Clipper] 自动保存失败:', error);
    }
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
      this.updateForm();
    } catch (error) {
      console.error('[Feishu Clipper] 加载配置失败:', error);
    }
  }

  /**
   * 更新表单
   */
  updateForm() {
    // 基本配置
    this.setInputValue('personalToken', this.config.personalToken);
    this.setInputValue('appId', this.config.appId);
    this.setInputValue('appSecret', this.config.appSecret);
    this.setInputValue('appToken', this.config.appToken);
    this.setInputValue('tableId', this.config.tableId);

    // 字段映射
    this.setInputValue('contentField', this.config.fieldMappings.content);
    this.setInputValue('titleField', this.config.fieldMappings.title);
    this.setInputValue('urlField', this.config.fieldMappings.url);
    this.setInputValue('timeField', this.config.fieldMappings.timestamp);
    this.setInputValue('noteField', this.config.fieldMappings.note);

    // 认证方式
    this.updateAuthMethod();

    // 设置选项
    document.getElementById('autoClosePopup').checked = this.config.settings.autoClosePopup;
    document.getElementById('showSelectionToolbar').checked = this.config.settings.showSelectionToolbar;
    document.getElementById('enableNotifications').checked = this.config.settings.enableNotifications;
  }

  setInputValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element && value) {
      element.value = value;
    }
  }

  /**
   * 切换认证方式
   */
  toggleAuthMethod() {
    this.config.authMethod = this.config.authMethod === 'personal' ? 'app' : 'personal';
    this.updateAuthMethod();
  }

  updateAuthMethod() {
    const toggle = document.getElementById('authMethodToggle');
    const personalSection = document.getElementById('personalTokenSection');
    const appSection = document.getElementById('appCredentialsSection');
    const authText = document.getElementById('authMethodText');

    const isPersonal = this.config.authMethod === 'personal';

    if (isPersonal) {
      toggle.classList.add('active');
      authText.textContent = '使用个人访问令牌（推荐）';
      personalSection.style.display = 'block';
      appSection.style.display = 'none';
    } else {
      toggle.classList.remove('active');
      authText.textContent = '使用自建应用凭证';
      personalSection.style.display = 'none';
      appSection.style.display = 'block';
    }
  }

  /**
   * 保存配置
   */
  async saveConfig(showMessage = true) {
    try {
      const config = this.getConfigFromForm();

      // 与background同步
      const response = await chrome.runtime.sendMessage({
        action: 'updateConfig',
        data: config
      });

      if (response.success) {
        this.config = config;
        if (showMessage) {
          this.showMessage('✓ 配置已保存', 'success');
        }
        return true;
      } else {
        throw new Error(response.error || '保存失败');
      }
    } catch (error) {
      console.error('[Feishu Clipper] 保存失败:', error);
      if (showMessage) {
        this.showMessage('保存失败: ' + error.message, 'error');
      }
      return false;
    }
  }

  /**
   * 从表单获取配置
   */
  getConfigFromForm() {
    const config = {
      appToken: document.getElementById('appToken').value.trim(),
      tableId: document.getElementById('tableId').value.trim(),
      fieldMappings: {
        content: document.getElementById('contentField').value.trim() || '内容',
        title: document.getElementById('titleField').value.trim() || '标题',
        url: document.getElementById('urlField').value.trim() || '网址',
        timestamp: document.getElementById('timeField').value.trim() || '创建时间',
        note: document.getElementById('noteField').value.trim() || '备注'
      },
      authMethod: this.config.authMethod,
      personalToken: document.getElementById('personalToken').value.trim(),
      appId: document.getElementById('appId').value.trim(),
      appSecret: document.getElementById('appSecret').value.trim(),
      settings: {
        autoClosePopup: document.getElementById('autoClosePopup').checked,
        showSelectionToolbar: document.getElementById('showSelectionToolbar').checked,
        enableNotifications: document.getElementById('enableNotifications').checked
      }
    };

    return config;
  }

  /**
   * 保存字段映射
   */
  async saveFieldMappings() {
    try {
      const config = this.getConfigFromForm();

      // 仅更新字段映射
      const response = await chrome.runtime.sendMessage({
        action: 'updateConfig',
        data: { fieldMappings: config.fieldMappings }
      });

      if (response.success) {
        this.config.fieldMappings = config.fieldMappings;
        this.showMessage('✓ 字段映射已保存', 'success');
      } else {
        throw new Error(response.error || '保存失败');
      }
    } catch (error) {
      console.error('[Feishu Clipper] 保存映射失败:', error);
      this.showMessage('保存失败: ' + error.message, 'error');
    }
  }

  /**
   * 显示消息
   */
  showMessage(message, type = 'info') {
    // 移除现有消息
    const existingMessage = document.querySelector('.message');
    if (existingMessage) {
      existingMessage.remove();
    }

    const messageElement = document.createElement('div');
    messageElement.className = `message ${type}`;
    messageElement.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      border-radius: 6px;
      font-size: 14px;
      z-index: 1000;
      animation: slideDown 0.3s ease-out;
    `;

    // 根据类型设置颜色
    const colors = {
      success: 'rgba(34, 197, 94, 0.9)',
      error: 'rgba(239, 68, 68, 0.9)',
      info: 'rgba(59, 130, 246, 0.9)'
    };

    messageElement.style.background = colors[type];
    messageElement.style.color = 'white';
    messageElement.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';

    messageElement.textContent = message;
    document.body.appendChild(messageElement);

    // 3秒后自动消失
    setTimeout(() => {
      messageElement.style.opacity = '0';
      messageElement.style.transform = 'translateY(-100%)';
      messageElement.style.transition = 'all 0.3s ease-out';
      setTimeout(() => {
        if (messageElement.parentNode) {
          messageElement.parentNode.removeChild(messageElement);
        }
      }, 300);
    }, 3000);
  }
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  new OptionsController();
});
