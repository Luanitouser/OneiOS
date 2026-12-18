// SPDX-License-Identifier: Apache-2.0
//! `build gunyah stage`: the image set, the boot disk and the GPL-2.0 host modules onto the phone, in the Gunyah
//! session's folder. From Cris's (crisazas) ios/scripts/stage-images.sh: a file whose size and SHA-256 on the phone
//! match is not pushed again (`--force` pushes it), and an empty data.img of `--data-gb` GiB is made when there is none.
//! The host modules go here and not in the runtime package, because the MIT package refuses any `.ko`.
//! The phone is the one `oneios_phone::adb` picks (`--serial`, ANDROID_SERIAL, or the only one attached).

use super::modules::HOST_MODULES;
use super::{need, sha256_file, Ctx, Result};
use oneios_common::job;
use oneios_phone::adb::Adb;
use std::path::{Path, PathBuf};

/// The Gunyah session's folder on the phone (runtime/scripts/oneios_gunyah.sh, ONEIOS_GUNYAH_STAGE).
pub(crate) const STAGE: &str = "/data/local/tmp/oneos-ios";

/// The image set's files the session opens, in the order they are pushed.
const IMAGES: [&str; 4] = ["os.img", "systemos.img", "app.img", "data.seed"];

/// The optional gh-hugepage-reserve KernelSU module (`build gunyah hugepage`), under out/gunyah/host and the stage.
const HUGEPAGE: &str = "ksu/gh-hugepage-reserve";

/// What goes to the phone: (local file, its path in the session's folder). The hugepage module's files come last,
/// when `build gunyah hugepage` made it. The session runs without it, with less unfragmented RAM.
fn files(ctx: &Ctx) -> Result<Vec<(PathBuf, String)>> {
    let mut list: Vec<(PathBuf, String)> = IMAGES.iter().map(|n| (ctx.images.join(n), (*n).to_owned())).collect();
    list.push((ctx.disk(), "droidvm-disk.img".to_owned()));
    for (_, _, module) in HOST_MODULES {
        let name = format!("mods/{module}.ko");
        list.push((ctx.host().join(&name), name));
    }
    let hugepage = ctx.host().join(HUGEPAGE);
    if hugepage.is_dir() {
        tree(&hugepage, HUGEPAGE, &mut list)?;
    }
    Ok(list)
}

/// Every regular file under `dir`, named `prefix/…`, in name order.
fn tree(dir: &Path, prefix: &str, list: &mut Vec<(PathBuf, String)>) -> Result<()> {
    let mut entries: Vec<_> = std::fs::read_dir(dir)
        .map_err(|e| format!("{}: {e}", dir.display()))?
        .collect::<std::io::Result<_>>()
        .map_err(|e| format!("{}: {e}", dir.display()))?;
    entries.sort_by_key(|e| e.file_name());
    for entry in entries {
        let name = format!("{prefix}/{}", entry.file_name().to_string_lossy());
        let kind = entry.file_type().map_err(|e| format!("{}: {e}", entry.path().display()))?;
        if kind.is_dir() {
            tree(&entry.path(), &name, list)?;
        } else if kind.is_file() {
            list.push((entry.path(), name));
        }
    }
    Ok(())
}

pub(crate) fn push(ctx: &Ctx) -> Result<()> {
    let list = files(ctx)?;
    for (path, name) in &list {
        let hint = if name.starts_with("mods/") {
            "build the host modules with `oneios-tool build gunyah host-mods`"
        } else {
            "build the image set with `oneios-tool build image --vm-backend gunyah` and the disk with `build gunyah disk`"
        };
        need(path, hint)?;
    }
    let adb = Adb::connect(ctx.serial.as_deref()).map_err(|e| e.to_string())?;
    let mut folders: Vec<String> =
        list.iter().filter_map(|(_, name)| name.rsplit_once('/').map(|(dir, _)| format!("{STAGE}/{dir}"))).collect();
    folders.push(format!("{STAGE}/logs"));
    folders.sort();
    folders.dedup();
    adb.root_ok(&format!("mkdir -p {}", folders.join(" ")), "making the session's folder")
        .map_err(|e| e.to_string())?;
    job::step("stage on the phone");
    let progress = job::Progress::new("stage on the phone", "files", list.len() as u64);
    for (path, name) in &list {
        let remote = format!("{STAGE}/{name}");
        let size = std::fs::metadata(path).map_err(|e| format!("{}: {e}", path.display()))?.len();
        if !ctx.force && same(&adb, &remote, size, &sha256_file(path)?)? {
            eprintln!("stage: {name} on the phone matches, not pushed");
        } else {
            let local = path.to_str().ok_or_else(|| format!("{}: not UTF-8", path.display()))?;
            adb.push(local, &remote).map_err(|e| e.to_string())?;
        }
        progress.add(1);
    }
    progress.finish();
    let gb = ctx.data_gb;
    adb.root_ok(&format!("[ -f {STAGE}/data.img ] || truncate -s {gb}G {STAGE}/data.img"), "making data.img")
        .map_err(|e| e.to_string())?;
    eprintln!("stage: {} files in {STAGE} (start with runtime/scripts/oneios_gunyah.sh)", list.len());
    Ok(())
}

/// True when the phone's copy has this size and SHA-256.
fn same(adb: &Adb, remote: &str, size: u64, sha: &str) -> Result<bool> {
    let ran = adb
        .root(&format!("stat -c %s {remote} 2>/dev/null && sha256sum {remote} 2>/dev/null"))
        .map_err(|e| e.to_string())?;
    Ok(ran.ok() && matches(&ran.out, size, sha))
}

/// Reads `stat -c %s` and `sha256sum` output.
fn matches(out: &str, size: u64, sha: &str) -> bool {
    let mut lines = out.lines();
    let remote_size = lines.next().and_then(|l| l.trim().parse::<u64>().ok());
    let remote_sha = lines.next().and_then(|l| l.split_whitespace().next());
    remote_size == Some(size) && remote_sha == Some(sha)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_phone_copy_matches_only_on_size_and_hash() {
        let sha = "ab".repeat(32);
        let out = format!("1024\n{sha}  /data/local/tmp/oneos-ios/os.img\n");
        assert!(matches(&out, 1024, &sha));
        assert!(!matches(&out, 1025, &sha));
        assert!(!matches(&out, 1024, &"cd".repeat(32)));
        assert!(!matches("", 1024, &sha));
    }

    #[test]
    fn the_stage_is_the_session_folder_and_holds_what_the_launch_opens() {
        let script = include_str!("../../../../../../runtime/scripts/oneios_gunyah.sh");
        assert!(script.contains(&format!("ONEIOS_GUNYAH_STAGE:-{STAGE}")));
        let launch = include_str!("../../../../../../runtime/gunyah/src/s25.rs");
        assert!(launch.contains(STAGE));
        for name in IMAGES.iter().chain(["droidvm-disk.img"].iter()) {
            assert!(launch.contains(name), "the S25 launch does not open {name}");
        }
    }

    #[test]
    fn the_stage_holds_the_host_modules_the_session_loads_and_the_hugepage_module() {
        let script = include_str!("../../../../../../runtime/scripts/oneios_gunyah.sh");
        assert!(script.contains(&format!("HP_MODULE_SRC=\"${{STAGE}}/{HUGEPAGE}\"")));
        let dir = std::env::temp_dir().join(format!("oneios-gunyah-stage-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let ctx = Ctx {
            root: dir.clone(),
            out: dir.join("out"),
            build: "24A446".to_owned(),
            images: dir.join("images"),
            kernel_kc: dir.join("kernel.kc"),
            addon: dir.join("addon"),
            serial: None,
            data_gb: 4,
            force: false,
            jobs: 1,
        };
        let names = |ctx: &Ctx| files(ctx).unwrap().into_iter().map(|(_, n)| n).collect::<Vec<_>>();
        let without = names(&ctx);
        for (_, _, module) in HOST_MODULES {
            assert!(without.contains(&format!("mods/{module}.ko")), "{module}");
        }
        assert!(!without.iter().any(|n| n.starts_with(HUGEPAGE)));
        let module = ctx.host().join(HUGEPAGE);
        std::fs::create_dir_all(module.join("system/lib")).unwrap();
        std::fs::write(module.join("service.sh"), "").unwrap();
        std::fs::write(module.join("system/lib/gh_hugepage_reserve.ko"), "").unwrap();
        let with = names(&ctx);
        assert_eq!(
            &with[with.len() - 2..],
            [format!("{HUGEPAGE}/service.sh"), format!("{HUGEPAGE}/system/lib/gh_hugepage_reserve.ko")]
        );
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
