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

const ring = z
  .array(position)
  .min(4, "A ring needs at least 4 positions")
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

export const fieldSchema = z.object({
  id: z.uuid({ version: "v4" }),
  name: z.string().trim().min(1, "Name is required").max(60, "Name is too long"),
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
export const fieldFormSchema = z.object({
  name: fieldSchema.shape.name,
  crop: fieldSchema.shape.crop,
  cadastralNumber: z
    .string()
    .trim()
    .refine((v) => v === "" || CADASTRAL_NUMBER.test(v), "Format: 0000000000:00:000:0000")
    .transform((v) => v || undefined),
});

export type FieldFormInput = z.input<typeof fieldFormSchema>;
export type FieldFormValues = z.output<typeof fieldFormSchema>;
