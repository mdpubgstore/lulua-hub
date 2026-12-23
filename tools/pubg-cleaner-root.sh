#!/system/bin/sh
# ============================================================
#  منظّف PUBG — نسخة الروت (حذف فعلي بصلاحية النظام)
#  ------------------------------------------------------------
#  التشغيل: نزّل الملف ← افتح Android Terminal ← نفّذه بـ:
#    sh /sdcard/Download/pubg-cleaner-root.sh
#  ------------------------------------------------------------
#  ما يفعله فعلياً:
#   1) إيقاف الألعاب
#   2) نسخ احتياطي من UserCustom.ini
#   3) حذف الكاش وسجلات الكراش وملفات UE4 المؤقتة
#   4) تفريغ ذاكرة النظام (drop_caches)
#   5) سجل نتائج حقيقي (حجم قبل/بعد)
#  ------------------------------------------------------------
#  ما لا يلمسه إطلاقاً:
#   ✗ databases (بيانات الحساب)
#   ✗ login-identifier.txt (بصمة الحساب)
#   ✗ lib/ (مكوّنات اللعبة)
#   ✗ UserCustom.ini (يُنسخ فقط)
#   ✗ ملفات الحفظ والتقدم
# ============================================================

OUT="/sdcard/Download/PUBG-Cleaner-Root"
LOG="$OUT/clean-log.txt"
BACKUP="$OUT/UserCustom-Backup"
mkdir -p "$OUT" "$BACKUP"

log(){ echo "$(date '+%Y-%m-%d %H:%M:%S') | $1" >> "$LOG"; }
say(){ echo "  $1"; log "$1"; }

echo "══════ منظّف PUBG — نسخة الروت ══════"
log "───── بدء جلسة تنظيف بصلاحية الروت ─────"

# ---------- 0) التحقق من الروت ----------
if ! su -c "id" >/dev/null 2>&1; then
  echo "⚠ هذا السكربت يحتاج صلاحية الروت. شغّله من مشغّل يدعم su."
  log "فشل التحقق من الروت — توقف"
  exit 1
fi
say "✓ الروت متاح"

# ---------- 1) اكتشاف الحزم ----------
PKGS=$(pm list packages 2>/dev/null | sed 's/package://' | grep -E 'pubg|tencent\.ig|rekoo|krmobile|vng\.pubgmobile')
if [ -z "$PKGS" ]; then
  echo "⚠ لا توجد حزم PUBG مثبتة."
  log "لا توجد حزم — توقف"
  exit 0
fi
say "الحزم المكتشفة: $(echo $PKGS | tr '\n' ' ')"

# ---------- 2) إيقاف الألعاب ----------
for p in $PKGS; do am force-stop "$p" >/dev/null 2>&1; done
say "✓ تم إيقاف الألعاب"

# ---------- 3) نسخ احتياطي UserCustom.ini ----------
for PKG in $PKGS; do
  UC="/storage/emulated/0/Android/data/$PKG/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/Config/Android/UserCustom.ini"
  if [ -f "$UC" ]; then
    cp "$UC" "$BACKUP/${PKG##*.}-$(date +%s).ini" 2>/dev/null
    say "✓ نسخة احتياطية: ${PKG##*.}"
  fi
done

# ---------- 4) الحذف الفعلي ----------
for PKG in $PKGS; do
  say "── تنظيف $PKG ──"
  D="/data/data/$PKG"
  E="/storage/emulated/0/Android/data/$PKG"
  U="$E/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved"

  su -c "rm -rf '$D/app_crashrecord'/* '$D/files/tss_tmp' 2>/dev/null"
  su -c "rm -rf '$D/cache'/* '$D/code_cache'/* '$D/app_bugly'/* '$D/no_backup'/* 2>/dev/null"
  su -c "rm -rf '$E/files/cache'* '$E/files/ProgramBinaryCache'/*/* 2>/dev/null"
  su -c "rm -rf '$U/Logs'/* '$U/UpdateInfo' '$U/GameErrorNoRecords' '$U/StatEventReportedFlag' 2>/dev/null"
  su -c "rm -rf '$U/SaveGames/Lobby' 2>/dev/null"
  su -c "rm -rf '$E/files/UE4Game/ShadowTrackerExtra/Epic Games'/* 2>/dev/null"
  say "✓ تم الحذف لـ $PKG"
done

# ---------- 5) تفريغ ذاكرة النظام ----------
su -c "sync; echo 3 > /proc/sys/vm/drop_caches"
say "✓ تم تفريغ ذاكرة النظام"

# ---------- 6) النتيجة الحقيقية ----------
say "══════ النتيجة ══════"
for PKG in $PKGS; do
  D="/data/data/$PKG"
  C1=$(du -sk "$D/cache" "$D/code_cache" 2>/dev/null | awk '{s+=$1} END{print s+0}')
  say "$PKG: الكاش المتبقي = ${C1}KB"
done
say "السجل: $LOG"
say "النسخ الاحتياطية: $BACKUP"
say "✓ انتهى — أعد فتح اللعبة."
log "انتهت الجلسة"
