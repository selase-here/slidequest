import BookOpen from 'lucide/dist/esm/icons/book-open.js';
import Trophy from 'lucide/dist/esm/icons/trophy.js';
import Upload from 'lucide/dist/esm/icons/upload.js';
import Sparkles from 'lucide/dist/esm/icons/sparkles.js';
import Swords from 'lucide/dist/esm/icons/swords.js';
import Search from 'lucide/dist/esm/icons/search.js';
import Moon from 'lucide/dist/esm/icons/moon.js';
import Sun from 'lucide/dist/esm/icons/sun.js';
import ChevronRight from 'lucide/dist/esm/icons/chevron-right.js';
import ChevronLeft from 'lucide/dist/esm/icons/chevron-left.js';
import ArrowRight from 'lucide/dist/esm/icons/arrow-right.js';
import ArrowLeft from 'lucide/dist/esm/icons/arrow-left.js';
import Check from 'lucide/dist/esm/icons/check.js';
import CheckCircle2 from 'lucide/dist/esm/icons/circle-check.js';
import LockKeyhole from 'lucide/dist/esm/icons/lock-keyhole.js';
import Heart from 'lucide/dist/esm/icons/heart.js';
import Zap from 'lucide/dist/esm/icons/zap.js';
import Plus from 'lucide/dist/esm/icons/plus.js';
import Library from 'lucide/dist/esm/icons/library.js';
import BookMarked from 'lucide/dist/esm/icons/book-marked.js';
import Lightbulb from 'lucide/dist/esm/icons/lightbulb.js';
import RotateCcw from 'lucide/dist/esm/icons/rotate-ccw.js';
import Trash2 from 'lucide/dist/esm/icons/trash-2.js';
import Pencil from 'lucide/dist/esm/icons/pencil.js';
import Gamepad2 from 'lucide/dist/esm/icons/gamepad-2.js';
import FileText from 'lucide/dist/esm/icons/file-text.js';
import Keyboard from 'lucide/dist/esm/icons/keyboard.js';
import ShieldCheck from 'lucide/dist/esm/icons/shield-check.js';
import CirclePlay from 'lucide/dist/esm/icons/circle-play.js';
import ArrowUpRight from 'lucide/dist/esm/icons/arrow-up-right.js';
import Download from 'lucide/dist/esm/icons/download.js';
import Bookmark from 'lucide/dist/esm/icons/bookmark.js';
import Crown from 'lucide/dist/esm/icons/crown.js';
import Image from 'lucide/dist/esm/icons/image.js';
import ScanText from 'lucide/dist/esm/icons/scan-text.js';
import Camera from 'lucide/dist/esm/icons/camera.js';
import RotateCw from 'lucide/dist/esm/icons/rotate-cw.js';
import NotebookPen from 'lucide/dist/esm/icons/notebook-pen.js';
import Pause from 'lucide/dist/esm/icons/pause.js';
import Play from 'lucide/dist/esm/icons/play.js';
import Compass from 'lucide/dist/esm/icons/compass.js';
import FlaskConical from 'lucide/dist/esm/icons/flask-conical.js';
import Map from 'lucide/dist/esm/icons/map.js';
import X from 'lucide/dist/esm/icons/x.js';
const icons = {
  BookOpen,
  Trophy,
  Upload,
  Sparkles,
  Swords,
  Search,
  Moon,
  Sun,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  LockKeyhole,
  Heart,
  Zap,
  Plus,
  Library,
  BookMarked,
  Lightbulb,
  RotateCcw,
  Trash2,
  Pencil,
  Gamepad2,
  FileText,
  Keyboard,
  ShieldCheck,
  CirclePlay,
  ArrowUpRight,
  Download,
  Bookmark,
  Crown,
  Image,
  ScanText,
  Camera,
  RotateCw,
  NotebookPen,
  Pause,
  Play,
  Compass,
  FlaskConical,
  Map,
  X,
};
export const h = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export function ic(name, size = 18) {
  const shapes = icons[name]
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('');
  return (
    '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" width="' +
    size +
    '" height="' +
    size +
    '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    shapes +
    '</svg>'
  );
}
export const sprite = (n, size = 46) =>
  '<span aria-hidden="true" class="sprite s' + n + '" style="--size:' + size + 'px"></span>';
export const item = (n, size = 48) =>
  '<span aria-hidden="true" class="item" style="--size:' +
  size +
  'px;background-position:' +
  ((n % 4) * 100) / 3 +
  '% ' +
  (n > 3 ? 100 : 0) +
  '%"></span>';
export const $ = (q) => document.querySelector(q);
export const all = (q) => Array.from(document.querySelectorAll(q));
export const bar = (n, max) =>
  '<span class="bar" aria-hidden="true"><i style="width:' +
  Math.min(100, Math.max(0, (n / Math.max(max, 1)) * 100)) +
  '%"></i></span>';
export const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
let timer;
export function say(message) {
  const el = $('#status');
  el.textContent = message;
  el.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('on'), 4100);
}
export const modal = $('#modal');
export function pop(title, html, cls = '') {
  modal.className = cls;
  modal.innerHTML =
    '<div class="modal-head"><h2 id="dialog-title">' +
    h(title) +
    '</h2><button aria-label="Close" data-do="close" class="icon-btn">' +
    ic('X') +
    '</button></div>' +
    html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
export const close = () => modal.close();
