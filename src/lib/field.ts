import { z } from "zod";

export const CROPS = ["wheat", "corn", "sunflower", "soy", "fallow"] as const;
export type Crop = (typeof CROPS)[number];

export const CROP_COLORS: Record<Crop, string> = {
  wheat: "#e9c46a",
  corn: "#f4a261",
  sunflower: "#ffd60a",
  soy: "#8ac926",
  fallow: "#adb5bd",
};

// GeoJSON positions are [longitude, latitude] in WGS84. The ranges catch swapped coordinates.
const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

/** More corners than any real field needs; keeps geometry checks and storage fast. */
export const MAX_CORNERS = 1_000;

const ring = z
  .array(position)
  .min(4, "A ring needs at least 4 positions")
  // A closed ring repeats its first corner at the end.
  .max(MAX_CORNERS + 1, `A boundary can have at most ${MAX_CORNERS} corners`)
  .refine(
    (r) => r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1],
    "A ring must be closed",
  );

export const polygonSchema = z.object({
  type: z.literal("Polygon"),
  // One outer ring only: fields with holes are out of scope.
  coordinates: z.tuple([ring]),
});

// Ukrainian cadastral number: KOATUU (10 digits) : zone : quarter : parcel, e.g. 3522586000:02:000:0123.
export const CADASTRAL_NUMBER = /^\d{10}:\d{2}:\d{3}:\d{4}$/;

export const NAME_MAX_LENGTH = 60;
// Longest valid number, "0000000000:00:000:0000"; the input stops there.
export const CADASTRAL_NUMBER_LENGTH = 22;

export const fieldSchema = z.object({
  id: z.uuid({ version: "v4" }),
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(NAME_MAX_LENGTH, `Name is too long (max ${NAME_MAX_LENGTH} characters)`)
    // Line breaks and tabs would break the two-line map label and the table.
    .regex(/^\P{Cc}*$/u, "Name cannot contain line breaks or tabs")
    // After the check above, so a line break is an error, not silently a space. \s also covers
    // the non-breaking spaces that come with text pasted from Word or Excel.
    .transform((name) => name.replace(/\s+/g, " ")),
  crop: z.enum(CROPS),
  // Optional: links the field to a land parcel in the State Land Cadastre.
  cadastralNumber: z
    .string()
    .trim()
    .regex(CADASTRAL_NUMBER, "Format: 0000000000:00:000:0000")
    .optional(),
  geometry: polygonSchema,
});

export type FieldPolygon = z.infer<typeof polygonSchema>;
export type Field = z.infer<typeof fieldSchema>;

/**
 * The editable part of a field, as the form sees it. Reuses the storage rules for name and crop;
 * the cadastral number is a text input, where "" means "none".
 */
/** Names are compared ignoring case and extra spaces: "south-1 " and "South-1" are the same. */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

/**
 * Form schema for editing one field. `others` are the farm's other fields: a name or a
 * cadastral number may not repeat one of theirs. An empty cadastral number is not a duplicate.
 */
export function fieldFormSchemaFor(others: Pick<Field, "name" | "cadastralNumber">[] = []) {
  const takenNames = new Map(others.map((f) => [normalizeName(f.name), f.name]));
  const takenNumbers = new Map(
    others.flatMap((f) => (f.cadastralNumber ? [[f.cadastralNumber, f.name] as const] : [])),
  );
  return z.object({
    name: fieldSchema.shape.name.refine((v) => !takenNames.has(normalizeName(v)), {
      error: (issue) => `A field named "${takenNames.get(normalizeName(String(issue.input)))}" already exists`,
    }),
    crop: fieldSchema.shape.crop,
    cadastralNumber: z
      .string()
      .trim()
      .refine((v) => v === "" || CADASTRAL_NUMBER.test(v), "Format: 0000000000:00:000:0000")
      .refine((v) => v === "" || !takenNumbers.has(v), {
        error: (issue) => `Already used by "${takenNumbers.get(String(issue.input).trim())}"`,
      })
      .transform((v) => v || undefined),
  });
}

/** The form schema without uniqueness checks, for types and single-field use. */
export const fieldFormSchema = fieldFormSchemaFor();

export type FieldFormInput = z.input<typeof fieldFormSchema>;
export type FieldFormValues = z.output<typeof fieldFormSchema>;
