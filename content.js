/**
 * 飞书多维表格剪藏工具 - Content Script
 * 处理网页文字选择和复制功能
 */

(function() {
  'use strict';

  // 配置
  const CONFIG = {
    selectionPanelId: 'feishu-clipper-panel',
    toolbarClass: 'feishu-clipper-toolbar',
    highlightClass: 'feishu-clipper-highlight',
    maxSelectionLength: 10000 // 最大选择字符数
  };

  let selectedText = '';
  let selectionRange = null;

  /**
   * 初始化
   */
  function init() {
    console.log('[Feishu Clipper] Content script loaded');
    addEventListeners();
    addSelectionEndListener();
  }

  /**
   * 添加事件监听器
   */
  function addEventListeners() {
    // 鼠标右键选择菜单
    document.addEventListener('mousedown', handleMouseDown);

    // 键盘快捷键
    document.addEventListener('keydown', handleKeyDown);
  }

  /**
   * 添加选择结束监听
   */
  function addSelectionEndListener() {
    const debounce = (fn, wait) => {
      let timeout;
      return function executedFunction(...args) {
        const later = () => {
          clearTimeout(timeout);
          fn(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
      };
    };

    const handleSelection = debounce(() => {
      handleTextSelection();
    }, 200);

    // 监听选择变化
    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('selectionchange', handleSelection);
  }

  /**
   * 处理文本选择
   */
  function handleTextSelection() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) {
      hideToolbar();
      return;
    }

    const text = selection.toString().trim();
    if (!text || text.length < 2) {
      hideToolbar();
      return;
    }

    // 检查是否在同一个元素内
    if (!isValidSelection(selection)) {
      return;
    }

    selectedText = text;
    selectionRange = selection.getRangeAt(0).cloneRange();

    // 显示工具栏
    showToolbar(selection);

    // 高亮选中的文本
    highlightSelection(selection);
  }

  /**
   * 检查选择是否有效
   */
  function isValidSelection(selection) {
    if (selection.rangeCount === 0) return false;

    const range = selection.getRangeAt(0);
    return range.startContainer.ownerDocument === document;
  }

  /**
   * 高亮选中的文本
   */
  function highlightSelection(selection) {
    // 移除之前的高亮
    removeHighlight();

    try {
      const range = selection.getRangeAt(0);
      const span = document.createElement('span');
      span.className = CONFIG.highlightClass;
      span.style.backgroundColor = 'rgba(6, 182, 212, 0.2)';
      span.style.transition = 'background-color 0.3s';

      range.surroundContents(span);
    } catch (e) {
      console.warn('[Feishu Clipper] 无法高亮文本:', e);
    }
  }

  /**
   * 移除高亮
   */
  function removeHighlight() {
    const highlights = document.querySelectorAll('.' + CONFIG.highlightClass);
    highlights.forEach(highlight => {
      const parent = highlight.parentNode;
      while (highlight.firstChild) {
        parent.insertBefore(highlight.firstChild, highlight);
      }
      parent.removeChild(highlight);
    });
  }

  /**
   * 显示工具栏
   */
  function showToolbar(selection) {
    hideToolbar();

    const toolbar = document.createElement('div');
    toolbar.className = CONFIG.toolbarClass;
    toolbar.id = CONFIG.toolbarClass + '-' + Date.now();

    // 获取选择位置
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // 设置样式
    toolbar.style.cssText = `
      position: absolute;
      top: ${rect.top + window.scrollY - 40}px;
      left: ${rect.left + window.scrollX}px;
      background: rgba(15, 23, 42, 0.9);
      color: white;
      padding: 8px 12px;
      border-radius: 6px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 13px;
      z-index: 999999;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      display: flex;
      gap: 8px;
      align-items: center;
      backdrop-filter: blur(10px);
    `;

    // 创建复制按钮
    const copyBtn = createButton('保存', () => {
      copySelection();
    });
    copyBtn.style.cssText = `
      background: transparent;
      color: white;
      border: 1px solid rgba(255, 255, 255, 0.3);
      padding: 4px 8px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    `;

    // 创建转存按钮
    const saveBtn = createButton('转存飞书', () => {
      saveToFeishu();
    });
    saveBtn.style.cssText = `
      background: #06b6d4;
      color: white;
      border: none;
      padding: 4px 8px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    `;

    toolbar.appendChild(copyBtn);
    toolbar.appendChild(saveBtn);

    document.body.appendChild(toolbar);

    // 添加悬停效果
    [copyBtn, saveBtn].forEach(btn => {
      btn.addEventListener('mouseenter', () => {
        btn.style.opacity = '0.8';
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.opacity = '1';
      });
    });
  }

  /**
   * 隐藏工具栏
   */
  function hideToolbar() {
    const toolbars = document.querySelectorAll('.' + CONFIG.toolbarClass);
    toolbars.forEach(toolbar => {
      if (toolbar.parentNode) {
        toolbar.parentNode.removeChild(toolbar);
      }
    });
  }

  /**
   * 创建按钮
   */
  function createButton(text, onClick) {
    const button = document.createElement('button');
    button.textContent = text;
    button.addEventListener('click', onClick);
    return button;
  }

  /**
   * 复制选择的内容
   */
  function copySelection() {
    if (!selectedText) return;

    navigator.clipboard.writeText(selectedText).then(() => {
      hideToolbar();
      removeHighlight();
      showToast('已复制到剪贴板', 'success');
    }).catch(err => {
      console.error('[Feishu Clipper] 复制失败:', err);
      showToast('复制失败', 'error');
    });
  }

  /**
   * 保存到飞书
   */
  function saveToFeishu() {
    if (!selectedText) return;

    // 获取页面信息
    const pageInfo = {
      title: document.title,
      url: window.location.href,
      content: selectedText,
      timestamp: Date.now()
    };

    // 发送消息到background script或popup
    chrome.runtime.sendMessage({
      action: 'saveToFeishu',
      data: pageInfo
    }, (response) => {
      if (response && response.success) {
        hideToolbar();
        removeHighlight();
        showToast('已保存到飞书', 'success');
      } else {
        console.error('[Feishu Clipper] 保存失败:', response.error);
        const errorMsg = response && response.error ? response.error : '未知错误';
        showToast('保存失败: ' + errorMsg, 'error');
      }
    });
  }

  /**
   * 显示提示消息
   */
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.textContent = message;

    const colors = {
      success: 'rgba(34, 197, 94, 0.9)',
      error: 'rgba(239, 68, 68, 0.9)',
      info: 'rgba(59, 130, 246, 0.9)'
    };

    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${colors[type]};
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 999999;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
    `;

    document.body.appendChild(toast);

    // 3秒后自动消失
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease-out';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 3000);
  }

  /**
   * 处理鼠标按下事件
   */
  function handleMouseDown(e) {
    // 如果点击在工具栏外部，隐藏工具栏
    const toolbar = document.querySelector('.' + CONFIG.toolbarClass);
    if (toolbar && !toolbar.contains(e.target)) {
      hideToolbar();
      removeHighlight();
    }
  }

  /**
   * 处理键盘快捷键
   */
  function handleKeyDown(e) {
    // Esc键取消选择
    if (e.key === 'Escape') {
      hideToolbar();
      removeHighlight();
      window.getSelection()?.removeAllRanges();
      return;
    }

    // Ctrl+Shift+F 快捷键保存到飞书
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) {
        selectedText = selection.toString().trim();
        selectionRange = selection.getRangeAt(0).cloneRange();
        saveToFeishu();
      } else {
        showToast('请先选择要保存的文本', 'error');
      }
    }

    // Ctrl+Shift+C 快捷键复制
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) {
        selectedText = selection.toString().trim();
        copySelection();
      } else {
        showToast('请先选择要复制的文本', 'error');
      }
    }
  }

  // 监听来自background或popup的消息
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getSelectedText') {
      const selection = window.getSelection();
      sendResponse({
        selectedText: selection ? selection.toString().trim() : ''
      });
    }
  });

  // 初始化
  init();

})();
