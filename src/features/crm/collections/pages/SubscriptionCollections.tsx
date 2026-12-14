import { useEffect, useMemo, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Loader2,
} from 'lucide-react';
import { api } from 'src/shared/api/axios';
import { Button } from 'src/components/ui/button';
import { Checkbox } from 'src/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Textarea } from 'src/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from 'src/components/ui/command';
import { cn } from 'src/lib/utils';
import { fetchBanks, fetchPaymentMethods } from 'src/features/crm/contracts/api/contractService';
import './subscription-collections.css';

export type CollectionContract = {
  contractId: number;
  customerCode: string;
  customerName: string;
  monthlyAmount: number;
  nextDueDate?: string | null;
};
type Balance = { month: string; outstandingAmount: number; fullyPaid: boolean };
type PaymentMethod = { id: number; code: string; name_ar?: string; name_en?: string };

const paymentMethodArabicName: Record<string, string> = {
  CASH: 'نقدي',
  BANK_TRANSFER: 'تحويل بنكي',
  BANKTRANSFER: 'تحويل بنكي',
  CREDIT_CARD: 'بطاقة ائتمانية',
  CHEQUE: 'شيك',
  INSTAPAY: 'إنستاباي',
  PAYSKY: 'باي سكاي',
  ONLINE_PAYMENT: 'دفع إلكتروني',
};
const cairoToday = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value || '';
  return `${value('year')}-${value('month')}-${value('day')}`;
};
const money = (value: number) =>
  `${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} EGP`;
const formatDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(value))
    : '—';
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat('ar-EG', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Cairo',
  }).format(new Date(`${month}-01T12:00:00`));
const methodName = (method?: PaymentMethod) =>
  method?.name_ar ||
  paymentMethodArabicName[String(method?.code || '').toUpperCase()] ||
  method?.name_en ||
  method?.code ||
  '';

function nextTwelveMonths() {
  const current = cairoToday().slice(0, 7);
  const [year, month] = current.split('-').map(Number);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(year, month - 1 + index, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  });
}

function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            'h-10 w-full justify-between font-normal',
            !selected && 'text-muted-foreground',
          )}
        >
          <span className="truncate">{selected?.label || placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        dir="rtl"
        align="start"
        className="subscription-collection-picker w-[var(--radix-popover-trigger-width)] p-0"
      >
        <Command>
          <CommandInput placeholder="اكتب للبحث..." />
          <CommandList>
            <CommandEmpty>لا توجد نتائج مطابقة.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={`${option.label} ${option.value}`}
                  onSelect={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      'ml-2 h-4 w-4',
                      value === option.value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <span className="truncate">{option.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function SubscriptionCollectionDialog({ selected, onClose, onCollected }: {
  selected: CollectionContract;
  onClose: () => void;
  onCollected: () => void;
}) {
  const [balances, setBalances] = useState<Record<string, Balance>>({});
  const [months, setMonths] = useState<string[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [banks, setBanks] = useState<any[]>([]);
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [collectionDate] = useState(cairoToday);
  const [notes, setNotes] = useState('');
  const [details, setDetails] = useState<Record<string, string>>({});
  const [dialogLoading, setDialogLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/collections/subscription-month-balances/${selected.contractId}`),
      fetchPaymentMethods(),
      fetchBanks(),
    ]).then(([response, paymentMethods, activeBanks]) => {
      if (!active) return;
      setMethods(paymentMethods || []);
      setBanks(activeBanks || []);
      if (paymentMethods?.[0]) setPaymentMethodId(String(paymentMethods[0].id));
      const rows: Balance[] = response.data.data || [];
      const map = Object.fromEntries(rows.map((item) => [item.month, item]));
      setBalances(map);
      setAmounts(
        Object.fromEntries(
          [...nextTwelveMonths(), ...rows.map((item) => item.month)].map((month) => [
            month,
            String(map[month]?.outstandingAmount ?? selected.monthlyAmount),
          ]),
        ),
      );
    }).catch(() => {
      if (active) setLoadError(true);
    }).finally(() => {
      if (active) setDialogLoading(false);
    });
    return () => { active = false; };
  }, [selected.contractId, selected.monthlyAmount]);

  const selectedMethod = methods.find((method) => String(method.id) === paymentMethodId);
  const selectedTotal = months.reduce((total, month) => total + Number(amounts[month] || 0), 0);

  const availableMonths = useMemo(
    () => [...new Set([...nextTwelveMonths(), ...Object.keys(balances)])].sort(),
    [balances],
  );
  const toggleMonth = (month: string) =>
    setMonths((current) =>
      current.includes(month)
        ? current.filter((item) => item !== month)
        : [...current, month].sort(),
    );
  const paid = (month: string) => Boolean(balances[month]?.fullyPaid);
  const maxAmount = (month: string) =>
    balances[month]?.outstandingAmount ?? selected?.monthlyAmount ?? 0;

  const submit = async () => {
    if (
      !selected ||
      !paymentMethodId ||
      !receiptNumber.trim() ||
      !/^\d+$/.test(receiptNumber.trim()) ||
      !months.length
    ) {
      toast.error('اختر شهراً واحداً على الأقل، وطريقة الدفع، وأدخل رقم إيصال رقمي.');
      return;
    }
    const invalid = months.some(
      (month) => !Number(amounts[month]) || Number(amounts[month]) > maxAmount(month),
    );
    if (invalid) {
      toast.error('تحقق من مبلغ كل شهر؛ يجب أن يكون أكبر من صفر ولا يتجاوز الرصيد المستحق.');
      return;
    }
    const methodCode = String(selectedMethod?.code || '')
      .replace(/_/g, '')
      .toUpperCase();
    const paymentDetails: Record<string, string> = {
      ...details,
      receiptNumber: receiptNumber.trim(),
    };
    if (['BANKTRANSFER', 'CHEQUE'].includes(methodCode) && !paymentDetails.bankId) {
      toast.error('اختر البنك.');
      return;
    }
    if (
      methodCode === 'BANKTRANSFER' &&
      (!paymentDetails.transferDate || !paymentDetails.referenceNumber)
    ) {
      toast.error('أدخل تاريخ التحويل والرقم المرجعي.');
      return;
    }
    if (
      ['INSTAPAY', 'PAYSKY'].includes(methodCode) &&
      (!paymentDetails.transactionDate || !paymentDetails.referenceNumber)
    ) {
      toast.error('أدخل تاريخ العملية والرقم المرجعي.');
      return;
    }
    if (
      methodCode === 'CHEQUE' &&
      (!paymentDetails.chequeNumber || !paymentDetails.chequeDueDate)
    ) {
      toast.error('أدخل رقم الشيك وتاريخ استحقاقه.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/collections/pay-selected-months', {
        contractId: selected.contractId,
        collectionDate: cairoToday(),
        receiptNumber: receiptNumber.trim(),
        paymentMethodId: Number(paymentMethodId),
        amount: selectedTotal,
        selectedMonths: months,
        monthPayments: months.map((month) => ({ month, amount: Number(amounts[month]) })),
        notes,
        paymentDetails,
      });
      toast.success('تم تسجيل تحصيل الاشتراكات بنجاح.');
      onClose();
      onCollected();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'تعذر تسجيل التحصيل.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent
        dir="rtl"
        className="subscription-collection-dialog max-h-[92dvh] max-w-4xl grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden p-4 sm:p-6"
      >
        <DialogHeader className="shrink-0 pr-7">
          <DialogTitle>تحصيل اشتراكات {selected.customerName}</DialogTitle>
          <DialogDescription>رقم العقد {selected.contractId}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain p-1">
          {loadError ? <p role="alert">تعذر تحميل أرصدة الاشتراكات أو بيانات الدفع. أغلق النافذة وأعد المحاولة.</p> : (dialogLoading ? (
            <div className="flex h-52 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 rounded-lg bg-muted/50 p-4 sm:grid-cols-3">
                <Info label="كود العميل" value={selected.customerCode} />
                <Info label="الاشتراك الشهري" value={money(selected.monthlyAmount)} />
                <Info label="تاريخ الاستحقاق" value={formatDate(selected.nextDueDate)} />
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label="تاريخ التحصيل">
                  <Input type="date" value={collectionDate} disabled readOnly />
                </Field>
                <Field label="رقم الإيصال">
                  <Input
                    inputMode="numeric"
                    value={receiptNumber}
                    onChange={(event) => setReceiptNumber(event.target.value.replace(/\D/g, ''))}
                    placeholder="رقم الإيصال"
                  />
                </Field>
                <Field label="طريقة الدفع">
                  <SearchableSelect
                    value={paymentMethodId}
                    onChange={setPaymentMethodId}
                    placeholder="اختر طريقة الدفع"
                    options={methods.map((method) => ({
                      value: String(method.id),
                      label: methodName(method),
                    }))}
                  />
                </Field>
              </div>
              {['BANKTRANSFER', 'CHEQUE'].includes(
                String(selectedMethod?.code || '')
                  .replace(/_/g, '')
                  .toUpperCase(),
              ) && (
                <Field label="البنك">
                  <SearchableSelect
                    value={details.bankId || ''}
                    onChange={(bankId) => setDetails((current) => ({ ...current, bankId }))}
                    placeholder="اختر البنك"
                    options={banks.map((bank) => ({
                      value: String(bank.id),
                      label:
                        bank.name_ar ||
                        bank.nameAr ||
                        bank.name_en ||
                        bank.nameEn ||
                        `بنك #${bank.id}`,
                    }))}
                  />
                </Field>
              )}
              {String(selectedMethod?.code || '')
                .replace(/_/g, '')
                .toUpperCase() === 'BANKTRANSFER' && (
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="تاريخ التحويل">
                    <Input
                      type="date"
                      value={details.transferDate || ''}
                      onChange={(e) =>
                        setDetails((c) => ({ ...c, transferDate: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="الرقم المرجعي">
                    <Input
                      value={details.referenceNumber || ''}
                      onChange={(e) =>
                        setDetails((c) => ({ ...c, referenceNumber: e.target.value }))
                      }
                    />
                  </Field>
                </div>
              )}
              {['INSTAPAY', 'PAYSKY'].includes(
                String(selectedMethod?.code || '')
                  .replace(/_/g, '')
                  .toUpperCase(),
              ) && (
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="تاريخ العملية">
                    <Input
                      type="date"
                      value={details.transactionDate || ''}
                      onChange={(e) =>
                        setDetails((c) => ({ ...c, transactionDate: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="الرقم المرجعي">
                    <Input
                      value={details.referenceNumber || ''}
                      onChange={(e) =>
                        setDetails((c) => ({ ...c, referenceNumber: e.target.value }))
                      }
                    />
                  </Field>
                </div>
              )}
              {String(selectedMethod?.code || '')
                .replace(/_/g, '')
                .toUpperCase() === 'CHEQUE' && (
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="رقم الشيك">
                    <Input
                      inputMode="numeric"
                      value={details.chequeNumber || ''}
                      onChange={(e) =>
                        setDetails((c) => ({
                          ...c,
                          chequeNumber: e.target.value.replace(/\D/g, ''),
                        }))
                      }
                    />
                  </Field>
                  <Field label="تاريخ الاستحقاق">
                    <Input
                      type="date"
                      value={details.chequeDueDate || ''}
                      onChange={(e) =>
                        setDetails((c) => ({ ...c, chequeDueDate: e.target.value }))
                      }
                    />
                  </Field>
                </div>
              )}
              <div>
                <h3 className="mb-3 font-semibold">الشهور المراد تحصيلها</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {availableMonths.map((month) => {
                    const completed = paid(month);
                    const checked = months.includes(month);
                    return (
                      <label
                        key={month}
                        className={`rounded-lg border p-3 ${completed ? 'bg-emerald-50 opacity-70' : checked ? 'border-primary bg-primary/5' : ''}`}
                      >
                        <div className="flex items-start gap-3">
                          <Checkbox
                            className="size-5 shrink-0"
                            checked={completed || checked}
                            disabled={completed}
                            onCheckedChange={() => toggleMonth(month)}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">{monthLabel(month)}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {completed ? 'مسدد بالكامل' : `المتبقي: ${money(maxAmount(month))}`}
                            </p>
                            {!completed && checked && (
                              <Input
                                className="mt-2 h-9"
                                type="number"
                                min="0.01"
                                max={maxAmount(month)}
                                step="0.01"
                                value={amounts[month] || ''}
                                onChange={(e) =>
                                  setAmounts((current) => ({
                                    ...current,
                                    [month]: e.target.value,
                                  }))
                                }
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
              <Field label="ملاحظات">
                <Textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="ملاحظات اختيارية"
                />
              </Field>
              <div className="rounded-lg bg-emerald-50 p-4 text-emerald-800">
                <span className="text-sm">إجمالي التحصيل</span>
                <p className="text-xl font-bold">{money(selectedTotal)}</p>
              </div>
            </div>
          ))}
        </div>
        <DialogFooter className="mt-0 shrink-0 flex-wrap gap-2 space-x-0 border-t pt-3 [&>button]:min-h-11 [&>button]:shrink-0 [&>button]:px-5 max-sm:[&>button]:grow">
          <Button onClick={() => void submit()} disabled={dialogLoading || loadError || saving}>
            {saving ? (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="ml-2 h-4 w-4" />
            )}
            تسجيل التحصيل
          </Button>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            إلغاء
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}
