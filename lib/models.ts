/**
 * The set of models this app is allowed to call. The API route validates the
 * model from the request body against this list, so a client cannot ask the
 * NIM endpoint for an arbitrary (and possibly expensive) model.
 *
 * Every id here must be a valid model on https://build.nvidia.com. Add more by
 * copying the model id from the NVIDIA catalog.
 */
export interface ChatModel {
  id: string;
  label: string;
  description: string;
}

export const MODELS: ChatModel[] = [
  {
    id: "meta/llama-3.3-70b-instruct",
    label: "Llama 3.3 70B",
    description: "Best quality. The default.",
  },
  {
    id: "meta/llama-3.1-8b-instruct",
    label: "Llama 3.1 8B",
    description: "Faster and lighter for quick turns.",
  },
];

export const DEFAULT_MODEL = MODELS[0].id;

export const MODEL_IDS: string[] = MODELS.map((m) => m.id);

/** True when `id` is a model this app is allowed to call. */
export function isAllowedModel(id: unknown): id is string {
  return typeof id === "string" && MODEL_IDS.includes(id);
}

/** Returns the model metadata for an id, falling back to the default model. */
export function getModel(id: string): ChatModel {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}
