import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import Swal from 'sweetalert2';
import { Check, ChevronsUpDown, FileText, Paperclip, Search, Ticket, X } from 'lucide-react';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Textarea } from 'src/components/ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { cn } from 'src/lib/utils';
import {
  addTicketAttachments,
  createTicket,
  getTicketContracts,
  type ContractOption,
  type TicketPriority,
  type TicketSource,
  type TicketType,
} from '../api/ticketWorkflowService';

const types: Array<{ value: TicketType; label: string }> = [
  { value: 'SOFTWARE_ISSUE', label: 'مشكلة في البرنامج' },
  { value: 'DATABASE_ISSUE', label: 'مشكلة في قاعدة البيانات' },
  { value: 'NETWORK_ISSUE', label: 'مشكلة في الشبكة' },
  { value: 'REPLICATION_ISSUE', label: 'مشكلة في مزامنة البيانات' },
  { value: 'HARDWARE_ISSUE', label: 'مشكلة في الأجهزة' },
  { value: 'INSTALLATION_SUPPORT', label: 'دعم التركيب والتشغيل' },
  { value: 'GENERAL_SUPPORT', label: 'دعم عام' },
];
const priorities: Array<[TicketPriority, string]> = [
  ['LOW', 'منخفضة'],
  ['NORMAL', 'عادية'],
  ['HIGH', 'مرتفعة'],
  ['URGENT', 'عاجلة'],
];
const sources: Array<[TicketSource, string]> = [
  ['PHONE', 'مكالمة هاتفية'],
  ['WHATSAPP', 'واتساب'],
  ['EMAIL', 'بريد إلكتروني'],
];

function TicketTypePicker({ value, onChange }: { value: TicketType; onChange: (value: TicketType) => void }) {
  const [open, setOpen] = useState(false);
  const selected = types.find((type) => type.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="h-11 w-full justify-between border-input bg-background px-3 font-normal hover:bg-background">
          <span className="truncate">{selected?.label || 'ابحث واختر تصنيف التذكرة'}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" dir="rtl" align="start">
        <Command>
          <CommandInput placeholder="ابحث باسم نوع المشكلة..." />
          <CommandList>
            <CommandEmpty>لا توجد نتائج.</CommandEmpty>
            <CommandGroup>
              {types.map((type) => (
                <CommandItem key={type.value} value={type.label} onSelect={() => { onChange(type.value); setOpen(false); }} className="py-2.5">
                  <Check className={cn('ml-2 h-4 w-4 shrink-0', value === type.value ? 'opacity-100' : 'opacity-0')} />
                  <span className="font-medium">{type.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function TicketPriorityPicker({ value, onChange }: { value: TicketPriority; onChange: (value: TicketPriority) => void }) {
  const [open, setOpen] = useState(false);
  const selected = priorities.find(([priority]) => priority === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="h-11 w-full justify-between border-input bg-background px-3 font-normal hover:bg-background">
          <span className="truncate">{selected?.[1] || 'ابحث واختر الأولوية'}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" dir="rtl" align="start">
        <Command>
          <CommandInput placeholder="ابحث باسم الأولوية..." />
          <CommandList>
            <CommandEmpty>لا توجد نتائج.</CommandEmpty>
            <CommandGroup>
              {priorities.map(([priority, label]) => (
                <CommandItem key={priority} value={label} onSelect={() => { onChange(priority); setOpen(false); }} className="py-2.5">
                  <Check className={cn('ml-2 h-4 w-4 shrink-0', value === priority ? 'opacity-100' : 'opacity-0')} />
                  <span className="font-medium">{label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function TicketSourcePicker({ value, onChange }: { value: TicketSource; onChange: (value: TicketSource) => void }) {
  const [open, setOpen] = useState(false);
  const selected = sources.find(([source]) => source === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="h-11 w-full justify-between border-input bg-background px-3 font-normal hover:bg-background">
          <span className="truncate">{selected?.[1] || 'ابحث واختر وسيلة التواصل'}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" dir="rtl" align="start">
        <Command>
          <CommandInput placeholder="ابحث باسم وسيلة التواصل..." />
          <CommandList>
            <CommandEmpty>لا توجد نتائج.</CommandEmpty>
            <CommandGroup>
              {sources.map(([source, label]) => (
                <CommandItem key={source} value={label} onSelect={() => { onChange(source); setOpen(false); }} className="py-2.5">
                  <Check className={cn('ml-2 h-4 w-4 shrink-0', value === source ? 'opacity-100' : 'opacity-0')} />
                  <span className="font-medium">{label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function CreateTicketWithAttachmentsPage() {
  const nav = useNavigate();
  const attachmentInput = useRef<HTMLInputElement>(null);
  const [contracts, setContracts] = useState<ContractOption[]>([]);
  const [contractSearch, setContractSearch] = useState('');
  const [contractsLoading, setContractsLoading] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    contractId: '',
    ticketType: 'SOFTWARE_ISSUE' as TicketType,
    priority: 'NORMAL' as TicketPriority,
    source: '' as TicketSource | '',
    subject: '',
    description: '',
  });
  const selectedContract = contracts.find(
    (contract) => String(contract.customer_code ?? '') === contractSearch.trim(),
  );
  useEffect(() => {
    void getTicketContracts()
      .then(setContracts)
      .catch(() => Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل العقود.', 'error'))
      .finally(() => setContractsLoading(false));
  }, []);
  const searchContract = (value: string) => {
    setContractSearch(value);
    setForm((current) => ({
      ...current,
      contractId: contracts.find((contract) => contract.customer_code === value.trim())
        ? String(contracts.find((contract) => contract.customer_code === value.trim())!.id)
        : '',
    }));
  };
  const submit = async () => {
    if (!form.contractId || !form.source || !form.subject.trim() || !form.description.trim())
      return void (await Swal.fire(
        'بيانات ناقصة',
        'اختر العقد ووسيلة التواصل وأدخل عنواناً ووصفاً للتذكرة.',
        'warning',
      ));
    setSaving(true);
    try {
      const created = await createTicket({
        contractId: Number(form.contractId),
        ticketType: form.ticketType,
        priority: form.priority,
        source: form.source,
        subject: form.subject.trim(),
        description: form.description.trim(),
      });
      if (files.length) await addTicketAttachments(created.ticket.id, files);
      await Swal.fire(
        'تم إنشاء التذكرة',
        files.length ? 'تم إنشاء التذكرة وإرفاق المستندات.' : 'تم إنشاء التذكرة.',
        'success',
      );
      nav('/tickets');
    } catch (e: any) {
      await Swal.fire(
        'تعذر إنشاء التذكرة',
        e?.response?.data?.message || 'تأكد من الملفات وحاول مرة أخرى.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  const removeFile = (index: number) => {
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
    if (attachmentInput.current) attachmentInput.current.value = '';
  };
  return (
    <div dir="rtl" className="w-full space-y-6 pb-8 text-right">
      <section className="rounded-xl border border-primary/15 bg-gradient-to-l from-primary/10 via-primary/5 to-transparent px-5 py-6 sm:px-7">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-sm">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">إنشاء تذكرة جديدة</h1>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              أضف تفاصيل واضحة لمساعدة الفريق على متابعة طلب العميل بسرعة ودقة.
            </p>
          </div>
        </div>
      </section>
      <Card className="overflow-hidden border-border/80 shadow-sm">
        <CardHeader className="border-b bg-muted/30 px-5 py-5 sm:px-7">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-sm text-white">
              1
            </span>
            بيانات التذكرة
          </CardTitle>
          {/* <p className="pr-9 text-sm text-muted-foreground">
            الحقول المعلّمة بـ * مطلوبة لإنشاء التذكرة.
          </p> */}
        </CardHeader>
        <CardContent className="space-y-7 px-5 py-6 sm:px-7">
          <div className="grid gap-2">
            <Label htmlFor="ticket-contract-search" className="font-medium">
              كود العميل<span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="ticket-contract-search"
                className="h-11 pr-10"
                inputMode="numeric"
                value={contractSearch}
                onChange={(e) => searchContract(e.target.value)}
                placeholder="اكتب كود العميل"
                aria-describedby="ticket-contract-help"
              />
            </div>
            {contractsLoading ? (
              <p id="ticket-contract-help" className="text-xs text-muted-foreground">
                جارٍ تحميل بيانات العقود...
              </p>
            ) : selectedContract ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                    ✓
                  </span>
                  <div>
                    <p className="text-sm font-semibold">
                      {selectedContract.customer_name_ar ||
                        selectedContract.customer_name_en ||
                        'عميل بدون اسم'}
                    </p>
                    <p className="text-xs text-muted-foreground">تم اختيار العقد بنجاح</p>
                  </div>
                </div>
                <span
                  dir="ltr"
                  className="rounded bg-background px-2 py-1 text-xs font-medium text-muted-foreground"
                >
                  {selectedContract.customer_code || '—'}
                </span>
              </div>
            ) : contractSearch.trim() ? (
              <p id="ticket-contract-help" className="text-xs text-destructive">
                لم يتم العثور على عقد مُعتمد بهذا الرقم.
              </p>
            ) : (
              <p id="ticket-contract-help" className="text-xs text-muted-foreground">
                أدخل رقم العقد المُعتمد لعرض بيانات العميل قبل إنشاء التذكرة.
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="ticket-subject" className="font-medium">
                اسم المشكلة <span className="text-destructive">*</span>
              </Label>
              <span className="text-xs tabular-nums text-muted-foreground">
                {form.subject.length}/200
              </span>
            </div>
            <Input
              id="ticket-subject"
              className="h-11"
              value={form.subject}
              maxLength={200}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="مثال: الجهاز لا يعمل في الفرع الرئيسي"
            />
          </div>
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="ticket-description" className="font-medium">
                وصف المشكلة <span className="text-destructive">*</span>
              </Label>
              <span className="text-xs text-muted-foreground">اذكر ما حدث ومتى بدأ</span>
            </div>
            <Textarea
              id="ticket-description"
              className="min-h-36 resize-y leading-6"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="اكتب تفاصيل طلب العميل، وأي رسائل خطأ ظهرت، والخطوات التي جُرّبت إن وُجدت."
            />
          </div>
          <div className="grid gap-5 rounded-lg border bg-muted/20 p-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label className="font-medium">
                تصنيف التذكرة
              </Label>
              <TicketTypePicker
                value={form.ticketType}
                onChange={(ticketType) => setForm({ ...form, ticketType })}
              />
            </div>
            <div className="grid gap-2">
              <Label className="font-medium">
                الأولوية
              </Label>
              <TicketPriorityPicker
                value={form.priority}
                onChange={(priority) => setForm({ ...form, priority })}
              />
            </div>
            <div className="grid gap-2">
              <Label className="font-medium">
                وسيلة التواصل <span className="text-destructive">*</span>
              </Label>
              <TicketSourcePicker
                value={form.source}
                onChange={(source) => setForm({ ...form, source })}
              />
            </div>
          </div>
          <div className="space-y-3 border-t pt-6">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-sm font-medium">
                2
              </span>
              <Label className="text-base font-semibold">
                المستندات والصور{' '}
                <span className="font-normal text-muted-foreground">(اختياري)</span>
              </Label>
            </div>
            <label
              htmlFor="ticket-attachments"
              className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-primary/35 bg-primary/5 px-5 py-7 text-center transition hover:border-primary hover:bg-primary/10"
            >
              <Paperclip className="mb-2 h-5 w-5 text-primary" />
              <span className="text-sm font-medium">اضغط لاختيار الملفات</span>
              <span className="mt-1 text-xs text-muted-foreground">
                PDF أو JPG أو PNG — حتى 5 ملفات، وبحد أقصى 5 ميجابايت للملف
              </span>
              <Input
                ref={attachmentInput}
                id="ticket-attachments"
                className="sr-only"
                type="file"
                multiple
                accept=".pdf,image/jpeg,image/png"
                onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 5))}
              />
            </label>
            {files.length > 0 && (
              <div className="grid gap-2">
                {files.map((file, index) => (
                  <div
                    key={`${file.name}-${file.lastModified}`}
                    className="flex items-center justify-between gap-3 rounded-md border bg-background px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate text-sm">{file.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {(file.size / 1024 / 1024).toFixed(1)} MB
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeFile(index)}
                      aria-label={`حذف ${file.name}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => nav('/tickets')}
              disabled={saving}
            >
              إلغاء والعودة
            </Button>
            <Button
              type="button"
              className="min-w-36"
              onClick={() => void submit()}
              disabled={saving}
            >
              {saving ? 'جارٍ إنشاء التذكرة...' : 'إنشاء التذكرة'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
