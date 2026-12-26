import { z } from "zod";
import type { ToolDef } from "./define.js";
import { anyObject, customField, customValues, plainId } from "./schemas.js";

const entity = z.enum(["person", "company"]).describe("Record type.");
const label = z.string().min(1).max(60).describe("Field label.");
const icon = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,39}$/)
  .describe("Icon name.");
const options = z
  .array(
    z.strictObject({
      id: z.string().max(40).optional(),
      label: z.string().min(1).max(60),
    })
  )
  .min(1)
  .max(50)
  .optional()
  .describe("Choices of a select or multi_select field.");

export const propertyTools: ToolDef[] = [
  {
    name: "getprospect.properties.list",
    title: "List Custom Fields",
    description: "List the workspace's person and company custom fields. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/custom-fields",
    input: { entity: entity.optional() },
    query: ["entity"],
    list: true,
    output: customField,
  },
  {
    name: "getprospect.properties.create",
    title: "Create Custom Field",
    description:
      "Create a custom field. Its key and type cannot change later. Free.",
    kind: "create",
    method: "POST",
    path: "/v2/custom-fields",
    input: {
      entity,
      label,
      type: z
        .enum([
          "text",
          "number",
          "date",
          "select",
          "multi_select",
          "checkbox",
          "url",
        ])
        .describe("Field type."),
      key: z
        .string()
        .regex(/^[A-Za-z][A-Za-z0-9_]{0,39}$/)
        .optional()
        .describe("Stable key; made from the label when absent."),
      icon: icon.optional(),
      options,
    },
    output: customField,
  },
  {
    name: "getprospect.properties.update",
    title: "Update Custom Field",
    description:
      "Change a field's label, icon or options. options replaces the whole list.",
    kind: "destroy",
    method: "PATCH",
    path: "/v2/custom-fields/{id}",
    input: {
      id: plainId("Custom field"),
      label: label.optional(),
      icon: icon.nullable().optional().describe("Icon name; null removes it."),
      options,
    },
    output: customField,
  },
  {
    name: "getprospect.properties.delete",
    title: "Delete Custom Field",
    description:
      "Delete a custom field and stop returning its values. Workspace admins only.",
    kind: "destroy",
    method: "DELETE",
    path: "/v2/custom-fields/{id}",
    input: { id: plainId("Custom field") },
    output: anyObject,
  },
  {
    name: "getprospect.properties.values",
    title: "Get Custom Field Values",
    description:
      "Read custom field values of up to 100 people or companies. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/custom-field-values",
    input: {
      entity,
      record_id: z
        .array(z.string())
        .min(1)
        .max(100)
        .describe("Person or company ids."),
    },
    query: ["entity", "record_id"],
    list: true,
    output: customValues,
  },
  {
    name: "getprospect.properties.setValues",
    title: "Set Custom Field Values",
    description:
      "Write one record's custom field values by key. Only the keys given change; null clears one. Free.",
    kind: "destroy",
    method: "PUT",
    path: "/v2/custom-field-values",
    input: {
      entity,
      record_id: plainId("Person or company"),
      values: z
        .record(z.string(), z.unknown())
        .describe("Field key to new value."),
    },
    output: customValues,
  },
];
