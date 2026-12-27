use serde::Serialize;
use std::process::Command;

#[derive(Serialize)]
struct GitFile {
  status: String,
  path: String,
}

#[derive(Serialize)]
struct GitCommit {
  hash: String,
  author: String,
  subject: String,
  #[serde(rename = "relativeTime")]
  relative_time: String,
}

#[derive(Serialize)]
struct GitState {
  branch: String,
  files: Vec<GitFile>,
  commits: Vec<GitCommit>,
}

fn git(repo_path: Option<&str>, args: &[&str]) -> Result<String, String> {
  let mut command = Command::new("git");
  if let Some(path) = repo_path.filter(|path| !path.trim().is_empty()) {
    command.arg("-C").arg(path);
  }
  let output = command.args(args).output().map_err(|error| format!("Could not start Git: {error}"))?;
  if !output.status.success() {
    let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
    return Err(if detail.is_empty() { "Git command failed.".into() } else { detail });
  }
  Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

#[tauri::command]
fn git_status(repo_path: Option<String>) -> Result<GitState, String> {
  let path = repo_path.as_deref();
  let branch = git(path, &["branch", "--show-current"])?.trim().to_string();
  let status = git(path, &["status", "--short", "--branch"])?;
  let files = status.lines().skip(1).filter_map(|line| {
    if line.len() < 3 { return None; }
    Some(GitFile {
      status: line.chars().take(2).collect::<String>().trim().to_string(),
      path: line.chars().skip(3).collect::<String>(),
    })
  }).collect();
  let log = git(path, &["log", "-12", "--format=%H%x1f%an%x1f%s%x1f%cr"]).unwrap_or_default();
  let commits = log.lines().filter_map(|line| {
    let mut fields = line.splitn(4, '\u{1f}');
    Some(GitCommit {
      hash: fields.next()?.chars().take(8).collect(),
      author: fields.next()?.to_string(),
      subject: fields.next()?.to_string(),
      relative_time: fields.next()?.to_string(),
    })
  }).collect();
  Ok(GitState { branch: if branch.is_empty() { "HEAD".into() } else { branch }, files, commits })
}

#[tauri::command]
fn git_commit(repo_path: Option<String>, message: String) -> Result<String, String> {
  let message = message.trim();
  if message.is_empty() { return Err("Enter a commit message.".into()); }
  let path = repo_path.as_deref();
  git(path, &["add", "-A"])?;
  git(path, &["commit", "-m", message])?;
  Ok("Commit created.".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_sql::Builder::default().build())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![git_status, git_commit])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
