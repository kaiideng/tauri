#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::Path;
use serde::{Deserialize, Serialize};
use sysinfo::{System, SystemExt};

// 窗口数据类型
#[derive(Debug, Serialize, Deserialize)]
struct WindowData {
    label: String,
    title: String,
    is_topmost: bool,
    opacity: f64,
    position: Position,
    size: Size,
}

#[derive(Debug, Serialize, Deserialize)]
struct Position {
    x: i32,
    y: i32,
}

#[derive(Debug, Serialize, Deserialize)]
struct Size {
    width: u32,
    height: u32,
}

// 保存的布局类型
#[derive(Debug, Serialize, Deserialize)]
struct WindowLayout {
    windows: Vec<WindowData>,
    timestamp: u64,
}

// 保存布局
#[tauri::command]
fn save_layout(layout: String) -> Result<(), String> {
    let path = get_layout_path();
    fs::write(path, layout).map_err(|e| e.to_string())?;
    Ok(())
}

// 恢复布局
#[tauri::command]
fn restore_layout() -> Result<String, String> {
    let path = get_layout_path();
    if !Path::new(&path).exists() {
        return Ok(String::new());
    }
    fs::read_to_string(path).map_err(|e| e.to_string())
}

// 获取系统资源
#[tauri::command]
fn get_system_resources() -> Result<(f32, f32), String> {
    let mut sys = System::new_all();
    sys.refresh_all();
    
    let cpu_usage = sys.global_cpu_info().cpu_usage();
    let total_memory = sys.total_memory();
    let used_memory = sys.used_memory();
    let memory_usage = (used_memory as f32 / total_memory as f32) * 100.0;
    
    Ok((cpu_usage, memory_usage))
}

// 获取布局文件路径
fn get_layout_path() -> String {
    let mut path = tauri::api::path::data_dir().unwrap();
    path.push("window-manager");
    path.push("layout.json");
    
    // 确保目录存在
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).unwrap();
    }
    
    path.to_str().unwrap().to_string()
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            save_layout,
            restore_layout,
            get_system_resources
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
