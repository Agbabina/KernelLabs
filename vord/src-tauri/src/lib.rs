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
  upstream: Option<String>,
  ahead: u32,
  behind: u32,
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

/// Splits the `## branch...origin/branch [ahead 2, behind 1]` header line.
fn parse_header(line: &str) -> (String, Option<String>, u32, u32) {
  let header = line.trim_start_matches("## ").trim();
  let mut parts = header.splitn(2, ' ');
  let branch_part = parts.next().unwrap_or("");
  let tracking = parts.next().unwrap_or("");
  let (branch, upstream) = match branch_part.split_once("...") {
    Some((local, remote)) => (local.to_string(), Some(remote.to_string())),
    None => (branch_part.to_string(), None),
  };
  let mut ahead = 0;
  let mut behind = 0;
  for token in tracking.split(&['[', ']', ','][..]) {
    let token = token.trim();
    if let Some(count) = token.strip_prefix("ahead ") {
      ahead = count.trim().parse().unwrap_or(0);
    }
    if let Some(count) = token.strip_prefix("behind ") {
      behind = count.trim().parse().unwrap_or(0);
    }
  }
  (branch, upstream, ahead, behind)
}

#[tauri::command]
fn git_status(repo_path: Option<String>) -> Result<GitState, String> {
  let path = repo_path.as_deref();
  let branch = git(path, &["branch", "--show-current"])?.trim().to_string();
  let status = git(path, &["status", "--short", "--branch"])?;
  let mut lines = status.lines();
  let (header_branch, upstream, ahead, behind) = lines
    .next()
    .filter(|line| line.starts_with("## "))
    .map(|line| parse_header(line))
    .unwrap_or_else(|| (branch.clone(), None, 0, 0));
  let files = lines.filter_map(|line| {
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
  Ok(GitState {
    branch: if header_branch.is_empty() { "HEAD".into() } else { header_branch },
    upstream,
    ahead,
    behind,
    files,
    commits,
  })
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

#[tauri::command]
fn git_pull(repo_path: Option<String>) -> Result<String, String> {
  let path = repo_path.as_deref();
  git(path, &["pull"])?;
  Ok("Pulled from the remote.".into())
}

#[tauri::command]
fn git_push(repo_path: Option<String>) -> Result<String, String> {
  let path = repo_path.as_deref();
  git(path, &["push"])?;
  Ok("Pushed to the remote.".into())
}

#[tauri::command]
fn git_stage_file(repo_path: Option<String>, path: String) -> Result<String, String> {
  let repo = repo_path.as_deref();
  if path.trim().is_empty() { return Err("Choose a file to stage.".into()); }
  git(repo, &["add", "--", &path])?;
  Ok(format!("Staged {path}."))
}

#[tauri::command]
fn git_discard_file(repo_path: Option<String>, path: String, untracked: bool) -> Result<String, String> {
  let repo = repo_path.as_deref();
  if path.trim().is_empty() { return Err("Choose a file to discard.".into()); }
  if untracked {
    git(repo, &["clean", "-f", "--", &path])?;
  } else {
    git(repo, &["checkout", "--", &path])?;
  }
  Ok(format!("Discarded changes to {path}."))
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
    .invoke_handler(tauri::generate_handler![
      git_status,
      git_commit,
      git_pull,
      git_push,
      git_stage_file,
      git_discard_file
    ])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
