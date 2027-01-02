"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

import { saveReservationSettings } from "@/app/actions/content/reservations";
import { useCanWrite } from "@/components/app/project-permissions";
import { RichTextEditor } from "@/components/content/content-form-controls";
import { SafeHtml } from "@/components/content/safe-html";
import { FormSaveActions } from "@/components/forms/form-save-actions";
import { useEntityAction } from "@/components/project-lists/use-entity-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addSlots,
  emptyHtmlToNull,
  formatCalendarDate,
  type ReservationSettings,
  type ReservationSlot,
  shortTime,
  WEEK_DAYS,
} from "@/lib/reservations";
import { useUnsavedWarning } from "@/lib/use-unsaved-warning";
import { humanizeWeekDay, type WeekDay } from "@/utils/helpers/humanize-enum";

function NumberField({
  id,
  label,
  help,
  ...input
}: Readonly<{ id: string; label: string; help?: string } & React.ComponentProps<typeof Input>>) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input aria-describedby={help ? `${id}-help` : undefined} id={id} inputMode="decimal" type="number" {...input} />
      {help ? (
        <p className="text-sm text-muted-foreground" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  );
}

function Section({ title, description, children }: Readonly<{ title: string; description: string; children: React.ReactNode }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
    </Card>
  );
}

function RemoveButton({ label, onClick }: Readonly<{ label: string; onClick: () => void }>) {
  return (
    <button
      aria-label={label}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:hidden"
      onClick={onClick}
      type="button"
    >
      <X aria-hidden className="h-4 w-4" />
    </button>
  );
}

function SlotsEditor({ slots, onChange }: Readonly<{ slots: ReservationSlot[]; onChange: (slots: ReservationSlot[]) => void }>) {
  const [days, setDays] = useState<WeekDay[]>([]);
  const [time, setTime] = useState("");
  const [capacity, setCapacity] = useState("1");
  const places = Number(capacity);
  const ready = days.length > 0 && time !== "" && Number.isInteger(places) && places >= 1 && places <= 100;

  function remove(slot: ReservationSlot) {
    onChange(slots.filter((other) => other !== slot));
  }

  return (
    <>
      {slots.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay horas. Sin ellas no se puede reservar.</p> : null}
      <dl className="space-y-2">
        {WEEK_DAYS.filter((day) => slots.some((slot) => slot.weekday === day)).map((day) => (
          <div className="grid gap-2 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-center" key={day}>
            <dt className="text-sm font-medium">{humanizeWeekDay(day)}</dt>
            <dd className="flex flex-wrap gap-2">
              {slots
                .filter((slot) => slot.weekday === day)
                .map((slot) => (
                  <span className="inline-flex items-center gap-1 rounded-lg border pl-3 text-sm tabular-nums" key={slot.startTime}>
                    {shortTime(slot.startTime)} · {slot.capacity} {slot.capacity === 1 ? "reserva" : "reservas"}
                    <RemoveButton
                      label={`Quitar ${humanizeWeekDay(day)} ${shortTime(slot.startTime)}`}
                      onClick={() => remove(slot)}
                    />
                  </span>
                ))}
            </dd>
          </div>
        ))}
      </dl>

      <div className="space-y-4 border-t pt-5">
        <div className="flex flex-wrap gap-2">
          {WEEK_DAYS.map((day) => (
            <label className="flex h-10 items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-primary has-checked:bg-primary/10" key={day}>
              <input
                checked={days.includes(day)}
                className="h-4 w-4 accent-primary"
                onChange={() => setDays(days.includes(day) ? days.filter((other) => other !== day) : [...days, day])}
                type="checkbox"
              />
              {humanizeWeekDay(day)}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="slot-time">Hora</Label>
            <Input id="slot-time" onChange={(event) => setTime(event.target.value)} type="time" value={time} />
          </div>
          <NumberField
            id="slot-capacity"
            label="Reservas a la vez"
            max={100}
            min={1}
            onChange={(event) => setCapacity(event.target.value)}
            step={1}
            value={capacity}
          />
          <Button disabled={!ready} onClick={() => onChange(addSlots(slots, days, time, places))} type="button" variant="outline">
            <Plus className="h-4 w-4" />
            Agregar hora
          </Button>
        </div>
      </div>
    </>
  );
}

function BlockedDatesEditor({
  dates,
  onChange,
}: Readonly<{ dates: ReservationSettings["blockedDates"]; onChange: (dates: ReservationSettings["blockedDates"]) => void }>) {
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");

  function add() {
    const others = dates.filter((blocked) => blocked.date !== date);
    onChange([...others, { date, reason: reason.trim() || null }].sort((a, b) => a.date.localeCompare(b.date)));
    setDate("");
    setReason("");
  }

  return (
    <>
      {dates.length > 0 ? (
        <ul className="divide-y rounded-lg border">
          {dates.map((blocked) => (
            <li className="flex items-center justify-between gap-3 py-1 pl-3 pr-1 text-sm" key={blocked.date}>
              <span>
                {formatCalendarDate(blocked.date)}
                {blocked.reason ? <span className="text-muted-foreground"> · {blocked.reason}</span> : null}
              </span>
              <RemoveButton
                label={`Quitar ${formatCalendarDate(blocked.date)}`}
                onClick={() => onChange(dates.filter((other) => other !== blocked))}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="blocked-date">Fecha</Label>
          <Input id="blocked-date" onChange={(event) => setDate(event.target.value)} type="date" value={date} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="blocked-reason">Motivo (opcional)</Label>
          <Input id="blocked-reason" maxLength={200} onChange={(event) => setReason(event.target.value)} value={reason} />
        </div>
        <Button disabled={!date} onClick={add} type="button" variant="outline">
          <Plus className="h-4 w-4" />
          Bloquear fecha
        </Button>
      </div>
    </>
  );
}

function HtmlField({
  label,
  help,
  value,
  readOnly,
  onChange,
}: Readonly<{ label: string; help: string; value: string | null; readOnly: boolean; onChange: (value: string) => void }>) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <p className="text-sm text-muted-foreground">{help}</p>
      {readOnly ? (
        <SafeHtml className="rounded-lg border p-3 text-sm" fallback="Sin texto." html={value} />
      ) : (
        <RichTextEditor label={label} onChange={onChange} placeholder="Escribe aquí…" value={value ?? ""} />
      )}
    </div>
  );
}

const NUMBER_FIELDS = ["minParty", "maxParty", "minAdvanceDays", "maxAdvanceDays", "holdMinutes"] as const;

export function ReservationSettingsForm({ projectId, settings }: Readonly<{ projectId: string; settings: ReservationSettings }>) {
  const readOnly = !useCanWrite();
  const { pending, runAction } = useEntityAction();
  const [form, setForm] = useState(settings);
  const [price, setPrice] = useState(settings.priceCents === null ? "" : String(settings.priceCents / 100));
  const [numbers, setNumbers] = useState(
    () => Object.fromEntries(NUMBER_FIELDS.map((name) => [name, String(settings[name])])) as Record<(typeof NUMBER_FIELDS)[number], string>,
  );
  const [dirty, setDirty] = useState(false);
  useUnsavedWarning(dirty);

  function update(changes: Partial<ReservationSettings>) {
    setForm((current) => ({ ...current, ...changes }));
    setDirty(true);
  }

  const numberField = (name: (typeof NUMBER_FIELDS)[number]) => ({
    id: name,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setNumbers({ ...numbers, [name]: event.target.value });
      setDirty(true);
    },
    required: true,
    step: 1,
    value: numbers[name],
  });

  function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: ReservationSettings = {
      ...form,
      minParty: Number(numbers.minParty),
      maxParty: Number(numbers.maxParty),
      minAdvanceDays: Number(numbers.minAdvanceDays),
      maxAdvanceDays: Number(numbers.maxAdvanceDays),
      holdMinutes: Number(numbers.holdMinutes),
      priceCents: price === "" ? null : Math.round(Number(price) * 100),
      internalEmail: form.internalEmail?.trim() || null,
      termsHtml: emptyHtmlToNull(form.termsHtml),
      instructionsHtml: emptyHtmlToNull(form.instructionsHtml),
    };
    runAction(
      () => saveReservationSettings(projectId, payload),
      { success: "Configuración guardada", error: "No se pudo guardar" },
      () => setDirty(false),
    );
  }

  return (
    <form onSubmit={onSubmit}>
      <fieldset className="space-y-6" disabled={readOnly || pending}>
        <Section description="Se cobra por persona al reservar. Cambiarlo no afecta a las reservas ya hechas." title="Precio y personas">
          <div className="grid gap-5 sm:grid-cols-3">
            <NumberField
              id="price"
              label="Precio por persona (Q)"
              max={100000}
              min={5}
              onChange={(event) => {
                setPrice(event.target.value);
                setDirty(true);
              }}
              step={0.01}
              value={price}
            />
            <NumberField label="Mínimo de personas" max={9} min={1} {...numberField("minParty")} />
            <NumberField help="Hasta 9 por reserva." label="Máximo de personas" max={9} min={numbers.minParty || 1} {...numberField("maxParty")} />
          </div>
        </Section>

        <Section description="Horas que se ofrecen cada semana y cuántas reservas caben en cada una." title="Horarios">
          <SlotsEditor onChange={(slots) => update({ slots })} slots={form.slots} />
        </Section>

        <Section description="Días en los que no se aceptan reservas nuevas. Las ya hechas no se cancelan." title="Fechas bloqueadas">
          <BlockedDatesEditor dates={form.blockedDates} onChange={(blockedDates) => update({ blockedDates })} />
        </Section>

        <Section description="Con cuánta anticipación se reserva y cuánto se aparta la hora mientras el cliente paga." title="Plazos">
          <div className="grid gap-5 sm:grid-cols-3">
            <NumberField help="0 permite reservar para hoy." label="Anticipación mínima (días)" max={365} min={0} {...numberField("minAdvanceDays")} />
            <NumberField label="Anticipación máxima (días)" max={365} min={numbers.minAdvanceDays || 0} {...numberField("maxAdvanceDays")} />
            <NumberField help="Entre 10 y 120." label="Minutos para pagar" max={120} min={10} {...numberField("holdMinutes")} />
          </div>
        </Section>

        <Section description="Lo que lee el cliente y a quién se avisa de cada reserva." title="Textos y avisos">
          <HtmlField
            help="El cliente debe aceptarlas para reservar. Incluye qué pasa si cancela."
            label="Condiciones"
            onChange={(termsHtml) => update({ termsHtml })}
            readOnly={readOnly}
            value={form.termsHtml}
          />
          <HtmlField
            help="Van en el correo de confirmación: cómo llegar, qué llevar."
            label="Indicaciones para la visita"
            onChange={(instructionsHtml) => update({ instructionsHtml })}
            readOnly={readOnly}
            value={form.instructionsHtml}
          />
          <div className="space-y-2">
            <Label htmlFor="internalEmail">Correo del café para avisos (opcional)</Label>
            <Input
              id="internalEmail"
              maxLength={180}
              onChange={(event) => update({ internalEmail: event.target.value })}
              type="email"
              value={form.internalEmail ?? ""}
            />
          </div>
        </Section>

        {readOnly ? null : <FormSaveActions isSubmitting={pending} stackOnSmallScreens submitLabel="Guardar configuración" />}
      </fieldset>
    </form>
  );
}
