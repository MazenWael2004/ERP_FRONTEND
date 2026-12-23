import { FormEvent, useContext, useEffect, useMemo, useState } from 'react';
import './internal-communications.css';
import { Bell, CalendarDays, ExternalLink, Mail, MapPin, Megaphone, Plus, Search, Send, X } from 'lucide-react';
import { api } from 'src/shared/api/axios';
import { AuthContext } from 'src/features/auth/context/AuthContext';
type Announcement = {
  id: number;
  title_ar: string;
  content_ar: string;
  priority: 'NORMAL' | 'IMPORTANT';
  published_at: string;
  created_by_name: string;
  is_read: boolean;
};
type Meeting = {
  id: number;
  title_ar: string;
  description_ar?: string | null;
  starts_at: string;
  ends_at?: string | null;
  location?: string | null;
  meeting_url?: string | null;
};
const date = (v?: string | null) => {
  if (!v) return '—';
  const value = new Date(v);
  const formattedDate = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Africa/Cairo',
      }).format(value);
  const formattedTime = new Intl.DateTimeFormat('ar-EG', {
        hour: 'numeric',
        minute: '2-digit',
        numberingSystem: 'latn',
        timeZone: 'Africa/Cairo',
      }).format(value);
  return <><bdi dir="ltr">{formattedDate}</bdi>{' '}{formattedTime}</>;
};
export default function InternalCommunications() {
  const auth = useContext(AuthContext),
    canManage = !!auth?.hasPermission('/announcements', 'READ');
  const [tab, setTab] = useState<'a' | 'm' | 'e'>('a'),
    [q, setQ] = useState(''),
    [priorityFilter, setPriorityFilter] = useState<'ALL' | Announcement['priority']>('ALL'),
    [a, setA] = useState<Announcement[]>([]),
    [m, setM] = useState<Meeting[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [modal, setModal] = useState<'' | 'a' | 'm' | 'e'>(''),
    [saving, setSaving] = useState(false);
  const [af, setAf] = useState({ titleAr: '', contentAr: '', priority: 'NORMAL', expiresAt: '' });
  const [mf, setMf] = useState({
    titleAr: '',
    descriptionAr: '',
    startsAt: '',
    endsAt: '',
    location: '',
    meetingUrl: '',
  });
  const [emailForm, setEmailForm] = useState({ to: '', cc: '', bcc: '', subject: '', message: '' });
  const senderName = auth?.user?.name_ar || auth?.user?.name_en || auth?.user?.username || 'B-Connect';
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [x, y] = await Promise.all([
        api.get('/internal-communications/announcements'),
        api.get('/internal-communications/meetings'),
      ]);
      setA(x.data?.data || []);
      setM(y.data?.data || []);
    } catch {
      setError('تعذر تحميل البيانات.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const rows = useMemo(
    () =>
      tab === 'a'
        ? a.filter(
            (x) =>
              `${x.title_ar} ${x.content_ar}`.includes(q.trim()) &&
              (priorityFilter === 'ALL' || x.priority === priorityFilter),
          )
        : tab === 'm' ? m.filter((x) =>
            `${x.title_ar} ${x.description_ar || ''} ${x.location || ''}`.includes(q.trim()),
          ) : [],
    [tab, a, m, q, priorityFilter],
  );
  const read = async (x: Announcement) => {
    if (x.is_read) return;
    setA((v) => v.map((i) => (i.id === x.id ? { ...i, is_read: true } : i)));
    try {
      await api.patch(`/internal-communications/announcements/${x.id}/read`);
    } catch {
      setA((v) => v.map((i) => (i.id === x.id ? { ...i, is_read: false } : i)));
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (modal === 'a')
        await api.post('/internal-communications/announcements', {
          ...af,
          expiresAt: af.expiresAt || null,
        });
      else if (modal === 'm')
        await api.post('/internal-communications/meetings', {
          ...mf,
          startsAt: mf.startsAt ? new Date(mf.startsAt).toISOString() : null,
          endsAt: mf.endsAt ? new Date(mf.endsAt).toISOString() : null,
          meetingUrl: mf.meetingUrl || null,
        });
      else await api.post('/internal-communications/emails', emailForm);
      setModal('');
      setAf({ titleAr: '', contentAr: '', priority: 'NORMAL', expiresAt: '' });
      setMf({
        titleAr: '',
        descriptionAr: '',
        startsAt: '',
        endsAt: '',
        location: '',
        meetingUrl: '',
      });
      setEmailForm({ to: '', cc: '', bcc: '', subject: '', message: '' });
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.message || 'تعذر حفظ البيانات.');
    } finally {
      setSaving(false);
    }
  };
  const unread = a.filter((x) => !x.is_read).length;
  return (
    <div dir="rtl" className="w-full space-y-6 p-4 md:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">الإعلانات والاجتماعات</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            تابع تعميمات الشركة ومواعيد الاجتماعات.
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <button
              onClick={() => setModal('m')}
              className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-bold hover:bg-muted"
            >
              <CalendarDays size={17} />
              إضافة اجتماع
            </button>
            <button
              onClick={() => setModal('a')}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
            >
              <Plus size={17} />
              إضافة إعلان
            </button>
            <button
              onClick={() => setModal('e')}
              className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-4 py-2 text-sm font-bold text-white hover:bg-sky-700"
            >
              <Mail size={17} />
              كتابة بريد
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          <button
            onClick={() => setTab('a')}
            className={`rounded-md px-4 py-2 text-sm font-bold ${tab === 'a' ? 'bg-background shadow text-primary' : 'text-muted-foreground'}`}
          >
            الإعلانات{' '}
            {unread > 0 && (
              <span className="me-1 rounded-full bg-red-500 px-1.5 text-xs text-white">
                {unread}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab('m')}
            className={`rounded-md px-4 py-2 text-sm font-bold ${tab === 'm' ? 'bg-background shadow text-primary' : 'text-muted-foreground'}`}
          >
            الاجتماعات
          </button>
          {canManage && (
            <button
              onClick={() => setTab('e')}
              className={`rounded-md px-4 py-2 text-sm font-bold ${tab === 'e' ? 'bg-background shadow text-primary' : 'text-muted-foreground'}`}
            >
              البريد الإلكتروني
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {tab === 'a' && (
            <div className="flex rounded-lg bg-muted p-1" aria-label="فلترة أولوية الإعلانات">
              {([
                ['ALL', 'الكل'],
                ['NORMAL', 'عادي'],
                ['IMPORTANT', 'مهم'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setPriorityFilter(value)}
                  className={`rounded-md px-3 py-2 text-sm font-bold transition-colors ${priorityFilter === value ? value === 'IMPORTANT' ? 'bg-amber-100 text-amber-800 shadow-sm' : value === 'NORMAL' ? 'bg-sky-100 text-sky-800 shadow-sm' : 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {tab !== 'e' && <label className="relative">
            <Search size={17} className="absolute right-3 top-2.5 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث..."
              className="h-10 w-full rounded-md border bg-background pr-9 pl-3 text-sm sm:w-56"
            />
          </label>}
        </div>
      </div>
      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      {tab === 'e' ? (
        <div className="rounded-xl border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-sky-700"><Mail size={27} /></div>
          <h2 className="mt-4 text-xl font-bold">إرسال بريد إلكتروني رسمي</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">أرسل رسالة منظمة بهوية الشركة إلى أي مستلم. سيظهر اسمك كمرسل، بينما تُرسل الرسالة من بريد الشركة المعتمد.</p>
          <button onClick={() => setModal('e')} className="mt-5 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"><Send size={17} /> كتابة بريد جديد</button>
        </div>
      ) : loading ? (
        <div className="py-16 text-center text-muted-foreground">جاري التحميل...</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
          لا توجد بيانات للعرض.
        </div>
      ) : (
        <div className="w-full space-y-4">
          {tab === 'a'
            ? (rows as Announcement[]).map((x) => (
                <article
                  key={x.id}
                  onClick={() => void read(x)}
                  className={`cursor-pointer rounded-xl border bg-card p-5 shadow-sm hover:shadow-md ${!x.is_read ? 'border-primary/50 ring-1 ring-primary/10' : ''}`}
                >
                  <div className="flex justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold text-primary">
                      <Megaphone size={19} />
                      إعلان
                    </span>
                    {x.priority === 'IMPORTANT' && (
                      <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">
                        مهم
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 text-lg font-bold">{x.title_ar}</h2>
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                    {x.content_ar}
                  </p>
                  <div className="mt-5 flex justify-between border-t pt-3 text-xs text-muted-foreground">
                    <span>{x.created_by_name}</span>
                    <span>تاريخ النشر: {date(x.published_at)}</span>
                  </div>
                  {!x.is_read && (
                    <div className="mt-3 flex items-center gap-1 text-xs font-bold text-primary">
                      <Bell size={13} />
                      جديد
                    </div>
                  )}
                </article>
              ))
            : (rows as Meeting[]).map((x) => (
                <article key={x.id} className="rounded-xl border bg-card p-5 shadow-sm">
                  <span className="flex items-center gap-2 text-xs font-bold text-violet-600">
                    <CalendarDays size={19} />
                    اجتماع
                  </span>
                  <h2 className="mt-4 text-lg font-bold">{x.title_ar}</h2>
                  {x.description_ar && (
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                      {x.description_ar}
                    </p>
                  )}
                  <div className="mt-4 space-y-2 border-t pt-3 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <CalendarDays size={16} />
                      <span>البداية: {date(x.starts_at)}</span>
                    </div>
                    {x.ends_at && (
                      <div className="flex items-center gap-2">
                        <CalendarDays size={16} />
                        <span>النهاية: {date(x.ends_at)}</span>
                      </div>
                    )}
                    {x.location && (
                      <div className="flex items-center gap-2">
                        <MapPin size={16} />
                        {x.location}
                      </div>
                    )}
                  </div>
                  {x.meeting_url && (
                    <a
                      href={x.meeting_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline"
                    >
                      فتح رابط الاجتماع <ExternalLink size={15} />
                    </a>
                  )}
                </article>
              ))}
        </div>
      )}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={submit}
            className="communications-popup max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-lg overflow-y-auto rounded-xl bg-background p-4 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex justify-between">
              <h2 className="text-lg font-bold">
                {modal === 'a' ? 'إضافة إعلان' : modal === 'm' ? 'إضافة اجتماع' : 'كتابة بريد إلكتروني'}
              </h2>
              <button type="button" onClick={() => setModal('')}>
                <X />
              </button>
            </div>
            {modal === 'a' ? (
              <div className="space-y-4">
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>عنوان الإعلان</span>
                  <input
                  required
                  value={af.titleAr}
                  onChange={(e) => setAf({ ...af, titleAr: e.target.value })}
                  placeholder="عنوان الإعلان"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>محتوى الإعلان</span>
                  <textarea
                  required
                  value={af.contentAr}
                  onChange={(e) => setAf({ ...af, contentAr: e.target.value })}
                  placeholder="محتوى الإعلان"
                  rows={5}
                  className="w-full rounded-md border bg-background p-3"
                />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>الأولوية</span>
                    <select
                    value={af.priority}
                    onChange={(e) => setAf({ ...af, priority: e.target.value })}
                    className="h-10 w-full rounded-md border bg-background px-3"
                  >
                    <option value="NORMAL">عادي</option>
                    <option value="IMPORTANT">مهم</option>
                  </select>
                  </label>
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>تاريخ انتهاء الإعلان (اختياري)</span>
                    <input
                    type="date"
                    lang="en"
                    value={af.expiresAt}
                    onChange={(e) => setAf({ ...af, expiresAt: e.target.value })}
                    className="h-10 w-full rounded-md border bg-background px-3"
                  />
                  </label>
                </div>
              </div>
            ) : modal === 'm' ? (
              <div className="space-y-4">
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>عنوان الاجتماع</span>
                  <input
                  required
                  value={mf.titleAr}
                  onChange={(e) => setMf({ ...mf, titleAr: e.target.value })}
                  placeholder="عنوان الاجتماع"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>وصف الاجتماع (اختياري)</span>
                  <textarea
                  value={mf.descriptionAr}
                  onChange={(e) => setMf({ ...mf, descriptionAr: e.target.value })}
                  placeholder="الوصف (اختياري)"
                  rows={3}
                  className="w-full rounded-md border bg-background p-3"
                />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>تاريخ ووقت البداية</span>
                    <input
                    required
                    type="datetime-local"
                    lang="en"
                    value={mf.startsAt}
                    onChange={(e) => setMf({ ...mf, startsAt: e.target.value })}
                    className="h-10 w-full rounded-md border bg-background px-3"
                  />
                  </label>
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>تاريخ ووقت النهاية (اختياري)</span>
                    <input
                    type="datetime-local"
                    lang="en"
                    value={mf.endsAt}
                    onChange={(e) => setMf({ ...mf, endsAt: e.target.value })}
                    className="h-10 w-full rounded-md border bg-background px-3"
                  />
                  </label>
                </div>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>المكان (اختياري)</span>
                  <input
                  value={mf.location}
                  onChange={(e) => setMf({ ...mf, location: e.target.value })}
                  placeholder="المكان (اختياري)"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>رابط الاجتماع (اختياري)</span>
                  <input
                  type="url"
                  value={mf.meetingUrl}
                  onChange={(e) => setMf({ ...mf, meetingUrl: e.target.value })}
                  placeholder="رابط الاجتماع (اختياري)"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm"><span className="text-muted-foreground">من: </span><span className="font-bold">{senderName} — B-Connect</span></div>
                <input required type="email" value={emailForm.to} onChange={(e) => setEmailForm({ ...emailForm, to: e.target.value })} placeholder="إلى (مثال: name@company.com)" className="h-10 w-full rounded-md border px-3" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input type="email" value={emailForm.cc} onChange={(e) => setEmailForm({ ...emailForm, cc: e.target.value })} placeholder="نسخة CC (اختياري)" className="h-10 w-full rounded-md border px-3" />
                  <input type="email" value={emailForm.bcc} onChange={(e) => setEmailForm({ ...emailForm, bcc: e.target.value })} placeholder="نسخة مخفية BCC (اختياري)" className="h-10 w-full rounded-md border px-3" />
                </div>
                <input required maxLength={200} value={emailForm.subject} onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })} placeholder="موضوع الرسالة" className="h-10 w-full rounded-md border px-3" />
                <textarea required rows={8} value={emailForm.message} onChange={(e) => setEmailForm({ ...emailForm, message: e.target.value })} placeholder="اكتب رسالتك هنا..." className="w-full rounded-md border p-3 leading-6" />
                <p className="text-xs leading-5 text-muted-foreground">ستُنسّق الرسالة تلقائياً بتصميم B-Connect الاحترافي، مع شعار الشركة وتوقيعك.</p>
              </div>
            )}
            <div className="communications-actions mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal('')}
                className="rounded-md border px-4 py-2 text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                disabled={saving}
                className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
              >
                {saving ? 'جاري الإرسال...' : modal === 'e' ? 'إرسال البريد' : 'نشر للجميع'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
