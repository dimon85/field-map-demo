"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import {
  CADASTRAL_NUMBER_LENGTH,
  fieldFormSchemaFor,
  NAME_MAX_LENGTH,
  type Field,
  type FieldFormInput,
  type FieldFormValues,
} from "@/lib/field";
import { areaHa } from "@/lib/geometry";
import { useFieldsStore } from "@/store/fields-store";
import { BoundaryEditor } from "./boundary-editor";
import { ConfirmDialog } from "./confirm-dialog";
import { CropSelect } from "./crop-select";

const inputClass =
  "rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none aria-invalid:border-red-500";

/**
 * Right-hand panel for the selected field. It sits beside the map, not over it, so the map
 * narrows and the field stays visible. Keyed by field id, so switching fields resets the form.
 */
export function FieldDetails() {
  const field = useFieldsStore((s) => s.fields.find((f) => f.id === s.selectedId));
  const mode = useFieldsStore((s) => s.mode);
  if (!field || mode === "draw") return null;
  if (mode === "edit") return <BoundaryEditor field={field} />;
  return <FieldPanel key={field.id} field={field} />;
}

function FieldPanel({ field }: { field: Field }) {
  const select = useFieldsStore((s) => s.select);
  const removeField = useFieldsStore((s) => s.removeField);
  const startEditing = useFieldsStore((s) => s.startEditing);

  return (
    <aside
      aria-label={`Field ${field.name}`}
      className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-gray-200 bg-gray-50 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{field.name}</h2>
          <p className="text-sm text-gray-500 tabular-nums">{areaHa(field.geometry).toFixed(2)} ha</p>
        </div>
        <button
          type="button"
          aria-label="Close field details"
          onClick={() => select(null)}
          className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-200 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
          ✕
        </button>
      </div>

      <FieldForm field={field} />

      <button
        type="button"
        onClick={startEditing}
        className="self-start rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
      >
        Edit boundary
      </button>

      <div className="mt-auto border-t border-gray-200 pt-4">
        <ConfirmDialog
          side="right"
          title={`Delete ${field.name}?`}
          description="The field and its boundary will be removed. This cannot be undone."
          confirmLabel="Delete field"
          onConfirm={() => removeField(field.id)}
          trigger={
            <button
              type="button"
              className="w-full rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none"
            >
              Delete field
            </button>
          }
        />
      </div>
    </aside>
  );
}

function FieldForm({ field }: { field: Field }) {
  const updateField = useFieldsStore((s) => s.updateField);
  // Read the other fields at validation time, so the uniqueness check never uses a stale list.
  const resolver: Resolver<FieldFormInput, unknown, FieldFormValues> = (values, context, options) => {
    const others = useFieldsStore.getState().fields.filter((f) => f.id !== field.id);
    return zodResolver(fieldFormSchemaFor(others))(values, context, options);
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FieldFormInput, unknown, FieldFormValues>({
    resolver,
    mode: "onBlur",
    defaultValues: {
      name: field.name,
      crop: field.crop,
      cadastralNumber: field.cadastralNumber ?? "",
    },
  });

  const onSubmit = (values: FieldFormValues) => {
    updateField(field.id, values);
    // The saved values become the new baseline, so the form is clean again.
    reset({ ...values, cadastralNumber: values.cadastralNumber ?? "" });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      aria-label="Field details"
      className="flex flex-col gap-3"
      noValidate
    >
      <FormRow id="field-name" label="Name" error={errors.name?.message}>
        <input
          id="field-name"
          maxLength={NAME_MAX_LENGTH}
          className={inputClass}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "field-name-error" : undefined}
          {...register("name")}
        />
      </FormRow>

      <FormRow id="field-crop" label="Crop">
        <Controller
          control={control}
          name="crop"
          render={({ field: { value, onChange, onBlur } }) => (
            <CropSelect id="field-crop" value={value} onChange={onChange} onBlur={onBlur} />
          )}
        />
      </FormRow>

      <FormRow
        id="field-cadastral"
        label="Cadastral number (optional)"
        error={errors.cadastralNumber?.message}
      >
        <input
          id="field-cadastral"
          inputMode="numeric"
          maxLength={CADASTRAL_NUMBER_LENGTH}
          placeholder="0000000000:00:000:0000"
          className={`${inputClass} font-mono`}
          aria-invalid={Boolean(errors.cadastralNumber)}
          aria-describedby={errors.cadastralNumber ? "field-cadastral-error" : undefined}
          {...register("cadastralNumber")}
        />
      </FormRow>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!isDirty}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-default disabled:opacity-50"
        >
          Save
        </button>
        <button
          type="button"
          disabled={!isDirty}
          onClick={() => reset()}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none disabled:cursor-default disabled:opacity-50"
        >
          Discard changes
        </button>
      </div>
    </form>
  );
}

function FormRow({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-gray-700">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
