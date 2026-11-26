import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(4, "Password is required"),
});

export const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/[0-9]/, "Include at least one number"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(80),
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["admin", "member"]),
  temporaryPassword: z
    .string()
    .min(8, "Temporary password must be at least 8 characters"),
});

export const plotFormSchema = z.object({
  cityId: z.number().int().positive("Select a city"),
  areaId: z.number().int().positive("Select an area/society"),
  blockId: z.number().int().positive("Select a block/phase/sector"),
  plotNumber: z
    .string()
    .trim()
    .min(1, "Plot number is required")
    .max(30, "Plot number is too long"),
  lengthFt: z.number().positive("Length must be > 0").max(1000),
  widthFt: z.number().positive("Width must be > 0").max(1000),
  price: z.number().positive("Price must be greater than 0"),
  askingPrice: z.number().positive().optional(),
  status: z.enum(["available", "sold"]),
  features: z.object({
    corner: z.boolean(),
    parkFacing: z.boolean(),
    mainRoad: z.boolean(),
  }),
  contact: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

export interface PlotSanityAlert {
  type: "warning" | "info";
  title: string;
  message: string;
}

/**
 * Checks price sanity (e.g. abnormally low/high PKR per sq ft or asking < price)
 * without blocking legitimate unusual deals.
 */
export function getPriceSanityAlerts(params: {
  price: number;
  askingPrice?: number;
  sqFt: number;
}): PlotSanityAlert[] {
  const alerts: PlotSanityAlert[] = [];
  if (params.sqFt <= 0 || params.price <= 0) return alerts;

  const ppsf = params.price / params.sqFt;

  if (ppsf < 1500) {
    alerts.push({
      type: "warning",
      title: "Unusually low price per sq ft",
      message: `Calculated Rs ${Math.round(ppsf).toLocaleString()} / sq ft. Check whether a zero was missed (e.g., Lac vs Crore).`,
    });
  } else if (ppsf > 45000) {
    alerts.push({
      type: "warning",
      title: "Unusually high price per sq ft",
      message: `Calculated Rs ${Math.round(ppsf).toLocaleString()} / sq ft. Verify plot dimensions and total price.`,
    });
  }

  if (params.askingPrice && params.askingPrice < params.price) {
    alerts.push({
      type: "info",
      title: "Asking price is below recorded price",
      message:
        "Asking price is typically equal to or higher than the deal/final price.",
    });
  }

  return alerts;
}
