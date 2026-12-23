#!/system/bin/sh
# ============================================================
#  منظّف PUBG — نسخة أندرويد (Root + صلاحيات كاشيت/سيرفر)
#  نسخة مدموجة ونظيفة من سكربتين (كل خمس أقيام + تقليل الكراش)
#  ------------------------------------------------------------
#  ما يفعله فعلياً:
#   1) إيقاف اللعبة + مسح سجلات Magisk (CusKit/Logs)
#   2) حذف سجلات الكراش وملفات tss المؤقتة (أقل كراش)
#   3) مسح الكاش العام: cache/volley، code_cache، app_bugly، no_backup
#   4) مسح كاش UE4: ProgramBinaryCache، Cache، Epic Games
#   5) مسح سجلات UE4: Logs، StatEventReportedFlag، GameErrorNoRecords، UpdateInfo
#   6) مسح مجلد الـ Lobby المؤقت (إعادة تحميله آمنة)
#   ------------------------------------------------------------
#  ما لا يفعله (ممنوع):
#   ✗ حذف /databases (بيانات الحساب وآخر اقتران)
#   ✗ حذف login-identifier.txt (بصمة الحساب/الهوية)
#   ✗ حذف ملفات lib/ (تعطيل مكونات اللعبة)
#   ✗ حذف UserCustom.ini (إعدادات اللاعب الشخصية)
#   ------------------------------------------------------------
#  يكتشف الحزم المثبتة تلقائياً عبر: pm list packages | grep pubg
#  يكتب سجل نتائج حقيقياً (لا نِسب وهمية) في مجلد التنزيلات.
# ============================================================

TAG="🧹 منظّف PUBG"
OUTDIR="/storage/emulated/0/Download/PUBG-Cleaner"
LOG="$OUTDIR/clean-log.txt"
BACKUP="$OUTDIR/UserCustom-Backup"
mkdir -p "$OUTDIR" "$BACKUP"

# ---------- دوال مساعدة ----------
b(){ command -v "$1" >/dev/null 2>&1; }
log(){ echo "$(date '+%Y-%m-%d %H:%M:%S') | $1" >> "$LOG"; }
size_of(){ du -sk "$1" 2>/dev/null | cut -f1; }
freed(){  # freed <before_kb> <after_kb>
  d=$(( $1 - $2 )); [ "$d" -lt 0 ] && d=0
  echo "$(( d / 1024 ))MB"
}

echo "══════ $TAG ══════"
log "───── بدء جلسة تنظيف ─────"

# ---------- 1) اكتشاف الحزم المثبتة تلقائياً ----------
PKGS=$(pm list packages 2>/dev/null | sed 's/package://' | grep -E 'pubg|tencent\.ig|rekoo|krmobile|vng\.pubgmobile')
if [ -z "$PKGS" ]; then
  echo "⚠ لا توجد أي حزمة PUBG مثبتة على هذا الجهاز."
  log "لا توجد حزم PUBG — انتهت الجلسة"
  exit 0
fi
echo "الحزم المكتشفة:"
echo "$PKGS" | sed 's/^/  • /'
log "الحزم المكتشفة: $(echo $PKGS | tr '\n' ' ')"

# ---------- 2) إيقاف الألعاب + مسح سجلات Magisk ----------
echo ""
echo "● إيقاف الألعاب ومسح سجلات Magisk ●"
for p in $PKGS; do am force-stop "$p" >/dev/null 2>&1; done
for d in /data/cache/magisk* /cache/magisk*; do rm -rf $d 2>/dev/null; done
log "تم إيقاف الألعاب + مسح سجلات Magisk"
echo "  تم."

# ---------- 3) معالجة كل حزمة ----------
TOTAL_BEFORE=0
TOTAL_AFTER=0
for PKG in $PKGS; do
  echo ""
  echo "── $PKG ──"
  log "معالجة $PKG"

  EXT="/storage/emulated/0/Android/data/$PKG"
  INT="/data/user/0/$PKG"
  INT2="/data/data/$PKG"

  # 3a) نسخة احتياطية من إعدادات اللاعب (قبل أي شيء)
  UC="$EXT/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/Config/Android/UserCustom.ini"
  if [ -f "$UC" ]; then
    B="$BACKUP/${PKG##*.}-UserCustom-$(date +%s).ini"
    cp "$UC" "$B" 2>/dev/null && echo "  • حُفظت نسخة احتياطية: ${B##*/}" && log "backup: ${B##*/}"
  else
    echo "  • لا يوجد UserCustom.ini (لم يُعدّله اللاعب)"
  fi

  # 3b) قياس قبل
  B1=$( (size_of "$INT/cache"; size_of "$INT/code_cache"; size_of "$INT/app_bugly"; size_of "$EXT/files/cache" 2>/dev/null; size_of "$EXT/files/UE4Game") 2>/dev/null | awk '{s+=$1} END{print s+0}')
  TOTAL_BEFORE=$((TOTAL_BEFORE + ${B1:-0}))

  # 3c) تنظيف سجلات الكراش + الكاش (نظيف — بلا databases/login/lib/UserCustom)
  rm -rf "$INT2/app_crashrecord"/* "$INT2/files/tss_tmp" 2>/dev/null
  rm -rf "$INT/app_crash"* "$INT/cache/volley" "$INT/code_cache"/* "$INT/app_bugly"/* "$INT/no_backup"/* 2>/dev/null
  rm -rf "$INT2/cache"/* "$INT2/app_bugly"/* "$INT2/code_cache"/* 2>/dev/null
  rm -rf "$EXT/files/cache"* "$EXT/files/ProgramBinaryCache"/*/* "$EXT/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/Cache" 2>/dev/null
  rm -rf "$EXT/files/UE4Game/ShadowTrackerExtra/Epic Games"/* 2>/dev/null
  rm -rf "$EXT/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/Logs"/* 2>/dev/null
  rm -rf "$EXT/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/StatEventReportedFlag" \
         "$EXT/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/GameErrorNoRecords" \
         "$EXT/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/UpdateInfo" 2>/dev/null
  rm -rf "$EXT/files/UE4Game/ShadowTrackerExtra/ShadowTrackerExtra/Saved/SaveGames/Lobby" 2>/dev/null
  rm -rf /data/media/0/Android/data/"$PKG"/cache 2>/dev/null

  # 3d) قياس بعد
  B2=$( (size_of "$INT/cache"; size_of "$INT/code_cache"; size_of "$INT/app_bugly"; size_of "$EXT/files/cache" 2>/dev/null; size_of "$EXT/files/UE4Game") 2>/dev/null | awk '{s+=$1} END{print s+0}')
  TOTAL_AFTER=$((TOTAL_AFTER + ${B2:-0}))

  F=$(freed ${B1:-0} ${B2:-0})
  echo "  ✓ تم التنظيف — مسح تقريبي: $F"
  log "$PKG | قبل=${B1:-0}KB بعد=${B2:-0}KB | مسح=$F"
done

# ---------- 4) النتيجة الحقيقية ----------
echo ""
echo "══════ النتيجة ══════"
SUM=$(freed $TOTAL_BEFORE $TOTAL_AFTER)
echo "  مسح إجمالي تقريبي: $SUM"
echo "  سجل النتائج: $LOG"
echo "  نسخ احتياطية UserCustom: $BACKUP"
echo "  ✓ انتهى — أعد فتح اللعبة."
log "انتهت الجلسة | الإجمالي=$SUM"
