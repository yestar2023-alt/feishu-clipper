/**
 * 飞书多维表格剪藏工具 - Popup Script
 * 处理UI交互和数据保存
 */

class PopupController {
  constructor() {
    this.currentTab = null;
    this.state = {
      selectedText: '',
      pageTitle: '',
      pageUrl: ''
    };
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.initTabs();
    this.loadCurrentSelection();
    this.loadConfig();
    this.checkConnection();
    console.log('[Feishu Clipper] Popup initialized');
  }

  /**
   * 设置事件监听器
   */
  setupEventListeners() {
    // 按钮事件
    document.getElementById('refreshBtn').addEventListener('click', () => {
      this.loadCurrentSelection();
    });

    document.getElementById('copyBtn').addEventListener('click', () => {
      this.copyToClipboard();
    });

    document.getElementById('saveBtn').addEventListener('click', () => {
      this.saveToFeishu();
    });

    document.getElementById('saveFieldsBtn').addEventListener('click', () => {
      this.saveFieldMappings();
    });

    // 设置链接
    document.getElementById('settingsLink').addEventListener('click', () => {
      this.switchToFieldsTab();
    });

    // 输入框实时保存
    document.getElementById('titleInput').addEventListener('input', (e) => {
      this.autoSave();
    });

    document.getElementById('noteInput').addEventListener('input', (e) => {
      this.autoSave();
    });

    // 配置输入框
    [
      'appTokenInput',
      'tableIdInput',
      'contentField',
      'titleField',
      'urlField',
      'timeField',
      'personalTokenInput',
      'appIdInput',
      'appSecretInput'
    ].forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('input', () => {
          this.updateConnectionStatus('unknown');
        });
      }
    });
  }

  /**
   * 初始化标签页
   */
  initTabs() {
    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const tabName = tab.dataset.tab;

        // 切换标签状态
        tabs.forEach(t => t.classList.remove('active'));
        tabContents.forEach(content => content.classList.remove('active'));

        tab.classList.add('active');
        document.getElementById(tabName + 'Tab').classList.add('active');
      });
    });
  }

  /**
   * 加载当前选择的文本
   */
  async loadCurrentSelection() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      this.currentTab = tab;

      // 检查tab是否有效
      if (!tab || !tab.id || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
        console.warn('[Feishu Clipper] 无效的标签页');
        this.updateUI();
        this.updateSaveButton();
        return;
      }

      // 获取页面中的选择（带错误处理）
      let response;
      try {
        response = await chrome.tabs.sendMessage(tab.id, { action: 'getSelectedText' });
      } catch (messageError) {
        // 如果发送消息失败，可能是content script没有正确注入
        console.warn('[Feishu Clipper] 发送消息失败，可能content script未加载:', messageError);

        // 重试一次
        try {
          await this.injectContentScript(tab.id);
          response = await chrome.tabs.sendMessage(tab.id, { action: 'getSelectedText' });
        } catch (retryError) {
          console.warn('[Feishu Clipper] 重试也失败:', retryError);
          response = { selectedText: '' };
        }
      }

      this.state.pageTitle = tab.title;
      this.state.pageUrl = tab.url;
      this.state.selectedText = response?.selectedText || '';

      this.updateUI();
      this.updateSaveButton();
    } catch (error) {
      console.warn('[Feishu Clipper] 无法获取选择:', error);
      this.updateUI();
      this.updateSaveButton();
    }
  }

  /**
   * 手动注入content script
   */
  async injectContentScript(tabId) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ['content.js']
      });
      console.log('[Feishu Clipper] Content script重新注入成功');
    } catch (error) {
      console.error('[Feishu Clipper] Content script注入失败:', error);
    }
  }

  /**
   * 更新UI
   */
  updateUI() {
    // 更新选中的文本
    const textElement = document.getElementById('selectedText');
    if (this.state.selectedText) {
      const truncatedText = this.truncateText(this.state.selectedText, 300);
      textElement.innerHTML = this.escapeHtml(truncatedText);
    } else {
      textElement.innerHTML = '<span class="empty-text">在网页上选择文本后...</span>';
    }

    // 更新标题
    const titleInput = document.getElementById('titleInput');
    if (!titleInput.value && this.state.pageTitle) {
      titleInput.value = this.truncateText(this.state.pageTitle, 100);
    }
  }

  /**
   * 更新保存按钮状态
   */
  updateSaveButton() {
    const saveBtn = document.getElementById('saveBtn');
    saveBtn.disabled = !this.state.selectedText;
  }

  /**
   * 加载配置
   */
  async loadConfig() {
    const response = await chrome.runtime.sendMessage({ action: 'getConfig' });
    if (response.success) {
      const config = response.data;

      // 更新输入框
      this.setInputValue('appTokenInput', config.appToken);
      this.setInputValue('tableIdInput', config.tableId);
      this.setInputValue('appIdInput', config.appId);
      this.setInputValue('appSecretInput', config.appSecret);
      this.setInputValue('personalTokenInput', config.personalToken);

      // 更新字段映射
      if (config.fieldMappings) {
        this.setInputValue('contentField', config.fieldMappings.content);
        this.setInputValue('titleField', config.fieldMappings.title);
        this.setInputValue('urlField', config.fieldMappings.url);
        this.setInputValue('timeField', config.fieldMappings.timestamp);
      }
    }
  }

  setInputValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element && value) {
      element.value = value;
    }
  }

  /**
   * 自动保存（延迟保存）
   */
  autoSave() {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }
    this.autoSaveTimer = setTimeout(() => {
      this.saveDraft();
    }, 1000);
  }

  /**
   * 保存草稿
   */
  async saveDraft() {
    try {
      const draft = {
        title: document.getElementById('titleInput').value,
        note: document.getElementById('noteInput').value,
        selectedText: this.state.selectedText,
        timestamp: Date.now()
      };
      await chrome.storage.local.set({ feishuDraft: draft });
    } catch (error) {
      console.warn('[Feishu Clipper] 保存草稿失败:', error);
    }
  }

  /**
   * 复制到剪贴板
   */
  async copyToClipboard() {
    if (!this.state.selectedText) {
      this.showMessage('请先选择要复制的文本', 'info');
      return;
    }

    try {
      await navigator.clipboard.writeText(this.state.selectedText);
      this.showMessage('✓ 已复制到剪贴板', 'success');
    } catch (error) {
      console.error('[Feishu Clipper] 复制失败:', error);
      this.showMessage('复制失败', 'error');
    }
  }

  /**
   * 保存到飞书
   */
  async saveToFeishu() {
    if (!this.state.selectedText) {
      this.showMessage('请先选择要保存的文本', 'info');
      return;
    }

    this.showLoading(true);

    try {
      const customTitle = document.getElementById('titleInput').value;
      const note = document.getElementById('noteInput').value;

      const data = {
        content: this.state.selectedText,
        title: customTitle || this.state.pageTitle,
        url: this.state.pageUrl,
        note: note,
        timestamp: Date.now()
      };

      const response = await chrome.runtime.sendMessage({
        action: 'saveToFeishu',
        data: data
      });

      if (response.success) {
        this.showMessage('✓ 保存成功', 'success');
        this.clearForm();
        setTimeout(() => {
          window.close();
        }, 1500);
      } else {
        this.showMessage('保存失败: ' + response.error, 'error');
      }
    } catch (error) {
      console.error('[Feishu Clipper] 保存失败:', error);
      this.showMessage('保存失败: ' + error.message, 'error');
    } finally {
      this.showLoading(false);
    }
  }

  /**
   * 测试连接
   */
  async testConnection() {
    const appToken = document.getElementById('appTokenInput').value.trim();
    const tableId = document.getElementById('tableIdInput').value.trim();

    if (!appToken || !tableId) {
      this.showMessage('请先填写 App Token 和 Table ID', 'info');
      return;
    }

    this.showLoading(true);

    try {
      // 先保存配置
      await this.saveFieldMappings();

      // 测试连接
      const response = await chrome.runtime.sendMessage({
        action: 'testConnection'
      });

      if (response.success) {
        this.updateConnectionStatus('connected');
        this.showMessage('✓ 连接成功', 'success');
      } else {
        this.showMessage('连接失败: ' + response.error, 'error');
      }
    } catch (error) {
      console.error('[Feishu Clipper] 测试连接失败:', error);
      this.showMessage('测试连接失败', 'error');
    } finally {
      this.showLoading(false);
    }
  }

  /**
   * 保存字段映射和配置
   */
  async saveFieldMappings() {
    try {
      const config = {
        appToken: document.getElementById('appTokenInput').value.trim(),
        tableId: document.getElementById('tableIdInput').value.trim(),
        appId: document.getElementById('appIdInput').value.trim(),
        appSecret: document.getElementById('appSecretInput').value.trim(),
        personalToken: document.getElementById('personalTokenInput').value.trim(),
        fieldMappings: {
          content: document.getElementById('contentField').value.trim() || '内容',
          title: document.getElementById('titleField').value.trim() || '标题',
          url: document.getElementById('urlField').value.trim() || '网址',
          timestamp: document.getElementById('timeField').value.trim() || '创建时间'
        }
      };

      await chrome.runtime.sendMessage({
        action: 'updateConfig',
        data: config
      });

      this.showMessage('配置已保存', 'success');
    } catch (error) {
      console.error('[Feishu Clipper] 保存配置失败:', error);
      this.showMessage('保存配置失败', 'error');
    }
  }

  /**
   * 检查连接状态
   */
  async checkConnection() {
    // 使用缓存的状态
    const now = Date.now();
    if (this.lastConnectionCheck && (now - this.lastConnectionCheck < 5000)) {
      return;
    }
    this.lastConnectionCheck = now;

    try {
      const response = await chrome.runtime.sendMessage({ action: 'testConnection' });
      if (response.success) {
        this.updateConnectionStatus('connected');
      } else {
        this.updateConnectionStatus('disconnected');
      }
    } catch (error) {
      console.warn('[Feishu Clipper] 检查连接失败:', error);
      this.updateConnectionStatus('disconnected');
    }
  }

  /**
   * 更新连接状态
   */
  updateConnectionStatus(status) {
    const statusElement = document.getElementById('connectionStatus');
  const statusText = document.getElementById('connectionText');

    statusElement.className = 'status-indicator status-' + status;

    switch (status) {
      case 'connected':
        statusText.textContent = '已连接';
        break;
      case 'disconnected':
        statusText.textContent = '未连接';
        break;
      case 'unknown':
      default:
        statusText.textContent = '未测试';
        break;
    }
  }

  /**
   * 切换到字段设置标签
   */
  switchToFieldsTab() {
    document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

    document.querySelector('[data-tab="fields"]').classList.add('active');
    document.getElementById('fieldsTab').classList.add('active');
  }

  /**
   * 显示加载状态
   */
  showLoading(show) {
    const loadingElement = document.getElementById('loading');
    const mainContent = document.getElementById('mainContent');

    if (show) {
      loadingElement.classList.add('active');
      mainContent.style.display = 'none';
    } else {
      loadingElement.classList.remove('active');
      mainContent.style.display = 'block';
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
    messageElement.textContent = message;

    document.body.appendChild(messageElement);

    // 3秒后自动消失
    setTimeout(() => {
      messageElement.style.opacity = '0';
      setTimeout(() => {
        if (messageElement.parentNode) {
          messageElement.parentNode.removeChild(messageElement);
        }
      }, 300);
    }, 3000);
  }

  /**
   * 清空表单
   */
  clearForm() {
    document.getElementById('noteInput').value = '';
    // 不清空标题，保留页面标题
    this.state.selectedText = '';
    this.updateUI();
    this.updateSaveButton();
  }

  /**
   * 截断文本
   */
  truncateText(text, maxLength = 100) {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  }

  /**
   * 转义HTML
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
