import { WebviewWindow, getCurrentWebviewWindow, getAllWebviewWindows } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/tauri';

// 窗口数据类型
interface WindowData {
  label: string;
  title: string;
  isTopmost: boolean;
  opacity: number;
  position: { x: number; y: number };
  size: { width: number; height: number };
}

// 保存的布局类型
interface WindowLayout {
  windows: WindowData[];
  timestamp: number;
}

let windowCounter = 0;

// 创建新窗口
async function createWindow() {
  windowCounter++;
  const label = `window-${windowCounter}`;
  const title = `新窗口 ${windowCounter}`;
  
  const newWindow = new Window(label, {
    title: title,
    width: 400,
    height: 300,
    x: 100 + windowCounter * 50,
    y: 100 + windowCounter * 50,
    transparent: true,
  });
  
  // 更新窗口列表
  updateWindowList();
}

// 关闭窗口
async function closeWindow(label: string) {
  const window = new Window(label);
  await window.close();
  updateWindowList();
}

// 切换窗口置顶
async function toggleTopmost(label: string) {
  const window = new Window(label);
  const isTopmost = await window.isAlwaysOnTop();
  await window.setAlwaysOnTop(!isTopmost);
  updateWindowList();
}

// 调节窗口透明度
async function setOpacity(label: string, opacity: number) {
  const window = new Window(label);
  // 透明度通过背景颜色的alpha通道实现
  await window.setBackgroundColor(`rgba(255, 255, 255, ${opacity})`);
}

// 切换窗口焦点
async function focusWindow(label: string) {
  const window = new Window(label);
  await window.setFocus();
}

// 更新窗口列表
async function updateWindowList() {
  const windowList = document.getElementById('window-list');
  if (!windowList) return;
  
  windowList.innerHTML = '';
  
  // 获取所有窗口
  const windows = await getAllWindows();
  
  for (const window of windows) {
    if (window.label === getCurrentWindow().label) {
      continue; // 跳过自己
    }
    
    const isTopmost = await window.isAlwaysOnTop();
    
    const windowItem = document.createElement('div');
    windowItem.className = 'window-item';
    
    windowItem.innerHTML = `
      <div style="flex: 1;">
        <strong>${await window.title()}</strong> (${window.label})
      </div>
      <button onclick="focusWindow('${window.label}')">激活</button>
      <button class="toggle-topmost" onclick="toggleTopmost('${window.label}')">
        ${isTopmost ? '取消置顶' : '置顶'}
      </button>
      <div class="opacity-control">
        <input 
          type="range" 
          min="0.1" 
          max="1" 
          step="0.1" 
          value="0.8"
          oninput="setOpacity('${window.label}', this.value)"
        />
        <span>透明度</span>
      </div>
      <button onclick="closeWindow('${window.label}')">关闭</button>
    `;
    
    windowList.appendChild(windowItem);
  }
}

// 保存窗口布局
async function saveLayout() {
  const windows = await getAllWindows();
  const layout: WindowLayout = { windows: [], timestamp: Date.now() };
  
  for (const window of windows) {
    if (window.label === getCurrentWindow().label) {
      continue; // 跳过自己
    }
    
    const [position, size, isTopmost, title] = await Promise.all([
      window.position(),
      window.innerSize(),
      window.isAlwaysOnTop(),
      window.title()
    ]);
    
    // 假设透明度是固定的，实际应用中需要单独存储
    const opacity = 0.8;
    
    layout.windows.push({
      label: window.label,
      title: title,
      isTopmost: isTopmost,
      opacity: opacity,
      position: { x: position.x, y: position.y },
      size: { width: size.width, height: size.height }
    });
  }
  
  // 使用Tauri的fs API保存布局
  await invoke('save_layout', { layout: JSON.stringify(layout) });
  alert('布局已保存');
}

// 恢复窗口布局
async function restoreLayout() {
  try {
    const layoutJson = await invoke<string>('restore_layout');
    if (!layoutJson) {
      alert('没有保存的布局');
      return;
    }
    
    const layout: WindowLayout = JSON.parse(layoutJson);
    
    // 关闭所有现有窗口（除了自己）
    const existingWindows = await getAllWindows();
    for (const window of existingWindows) {
      if (window.label !== getCurrentWindow().label) {
        await window.close();
      }
    }
    
    // 重新创建窗口
    for (const windowData of layout.windows) {
      const newWindow = new Window(windowData.label, {
        title: windowData.title,
        width: windowData.size.width,
        height: windowData.size.height,
        x: windowData.position.x,
        y: windowData.position.y,
        transparent: true,
        alwaysOnTop: windowData.isTopmost
      });
    }
    
    updateWindowList();
    alert('布局已恢复');
  } catch (error) {
    alert('恢复布局失败: ' + error);
  }
}

// 更新系统资源信息
async function updateResources() {
  try {
    const resources = await invoke<{ cpu: number; memory: number }>('get_system_resources');
    const resourcesInfo = document.getElementById('resources-info');
    if (resourcesInfo) {
      resourcesInfo.innerHTML = `
        <p>CPU 使用率: ${resources.cpu.toFixed(1)}%</p>
        <p>内存 使用率: ${resources.memory.toFixed(1)}%</p>
      `;
    }
  } catch (error) {
    console.error('获取资源信息失败:', error);
  }
}

// 初始化
window.addEventListener('DOMContentLoaded', () => {
  // 绑定按钮事件
  const createBtn = document.getElementById('create-window');
  const saveBtn = document.getElementById('save-layout');
  const restoreBtn = document.getElementById('restore-layout');
  
  createBtn?.addEventListener('click', createWindow);
  saveBtn?.addEventListener('click', saveLayout);
  restoreBtn?.addEventListener('click', restoreLayout);
  
  // 定期更新窗口列表和资源信息
  updateWindowList();
  updateResources();
  setInterval(updateWindowList, 1000);
  setInterval(updateResources, 2000);
  
  // 暴露函数到全局
  (window as any).closeWindow = closeWindow;
  (window as any).toggleTopmost = toggleTopmost;
  (window as any).setOpacity = setOpacity;
  (window as any).focusWindow = focusWindow;
});
