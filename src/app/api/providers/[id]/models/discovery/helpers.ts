import { isSelfHostedChatProvider } from "@/shared/constants/providers";
import type { SyncedAvailableModel } from "@/lib/db/models";
import type { LocalCatalogModel } from "@/lib/providers/staticModels";

export type JsonRecord = Record<string, unknown>;

export function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

export function toNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getProviderBaseUrl(providerSpecificData: unknown): string | null {
  const data = asRecord(providerSpecificData);
  const baseUrl = data.baseUrl;
  return typeof baseUrl === "string" && baseUrl.trim().length > 0 ? baseUrl : null;
}

export function normalizeAzureOpenAIBaseUrl(baseUrl: string) {
  return baseUrl
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/openai$/i, "")
    .replace(/\/openai\/deployments\/[^/]+\/chat\/completions.*$/i, "");
}

export function getAzureOpenAIApiVersion(providerSpecificData: unknown) {
  const data = asRecord(providerSpecificData);
  const apiVersion =
    toNonEmptyString(data.apiVersion) || toNonEmptyString(data.validationApiVersion);
  return apiVersion || "2024-12-01-preview";
}

export function isLocalOpenAIStyleProvider(provider: string): boolean {
  return isSelfHostedChatProvider(provider);
}

export function mergeLocalCatalogModels<T extends LocalCatalogModel, U extends LocalCatalogModel>(
  registryCatalogModels: T[],
  specialtyCatalogModels: U[]
): Array<T | U> {
  if (registryCatalogModels.length === 0) return specialtyCatalogModels;

  const registryModelIds = new Set(registryCatalogModels.map((model) => model.id));
  return [
    ...registryCatalogModels,
    ...specialtyCatalogModels.filter((model) => !registryModelIds.has(model.id)),
  ];
}

export type SyncedLocalCatalogModel = LocalCatalogModel &
  Pick<SyncedAvailableModel, "capabilities" | "capabilityOverrides" | "compat">;

export function toSyncedLocalCatalogModel(model: SyncedAvailableModel): SyncedLocalCatalogModel {
  return {
    id: model.id,
    name: model.name || model.id,
    ...(model.apiFormat ? { apiFormat: model.apiFormat } : {}),
    ...(model.supportedEndpoints ? { supportedEndpoints: model.supportedEndpoints } : {}),
    ...(model.capabilities ? { capabilities: model.capabilities } : {}),
    ...(model.capabilityOverrides ? { capabilityOverrides: model.capabilityOverrides } : {}),
    ...(model.compat ? { compat: model.compat } : {}),
  };
}

export function assignLocalCatalogField(
  target: Record<string, unknown>,
  key: string,
  value: unknown,
  include = true
) {
  if (!include || value === undefined || value === null) return;
  target[key] = value;
}

export function toLocalCatalogResponseModel(
  model: LocalCatalogModel,
  provider: string,
  ownedByProvider: boolean,
  includeProviderFirstMetadata: boolean
) {
  const record = model as Record<string, unknown>;
  const out: Record<string, unknown> = {
    id: model.id,
    name: model.name || model.id,
  };
  assignLocalCatalogField(out, "apiFormat", record.apiFormat);
  assignLocalCatalogField(out, "supportedEndpoints", record.supportedEndpoints);
  assignLocalCatalogField(out, "capabilities", record.capabilities, includeProviderFirstMetadata);
  assignLocalCatalogField(
    out,
    "capabilityOverrides",
    record.capabilityOverrides,
    includeProviderFirstMetadata
  );
  assignLocalCatalogField(out, "compat", record.compat, includeProviderFirstMetadata);
  assignLocalCatalogField(out, "owned_by", provider, ownedByProvider);
  return out;
}

const DISCOVERY_MODEL_CANONICAL_FIELDS = new Set([
  "id",
  "name",
  "display_name",
  "displayName",
  "model",
  "object",
  "provider",
  "capabilities",
  "capabilityOverrides",
  "compat",
  "contextLength",
  "inputTokenLimit",
  "outputTokenLimit",
  "supportsVision",
  "supportsTools",
  "toolCalling",
  "supportsThinking",
  "supportsReasoning",
  "supportsXHighEffort",
  "supportsMaxEffort",
  "defaultThinkingBudget",
  "thinkingBudgetCap",
  "maxThinkingBudget",
  "thinkingOverhead",
  "adaptiveMaxTokens",
  "interleavedField",
  "targetFormat",
  "unsupportedParams",
  "normalizeToolCallId",
  "preserveOpenAIDeveloperRole",
  "compatByProtocol",
  "upstreamHeaders",
]);

export function getDiscoveryModelId(model: unknown): string | null {
  const record = asRecord(model);
  return (
    toNonEmptyString(record.id) || toNonEmptyString(record.name) || toNonEmptyString(record.model)
  );
}

export function toApiDiscoveryResponseModel(
  rawModel: unknown,
  persistedModel: SyncedAvailableModel
): Record<string, unknown> {
  const raw = asRecord(rawModel);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!DISCOVERY_MODEL_CANONICAL_FIELDS.has(key) && value !== undefined) out[key] = value;
  }
  out.id = persistedModel.id;
  out.name = persistedModel.name || persistedModel.id;
  assignLocalCatalogField(out, "apiFormat", persistedModel.apiFormat);
  assignLocalCatalogField(out, "supportedEndpoints", persistedModel.supportedEndpoints);
  assignLocalCatalogField(out, "description", persistedModel.description);
  assignLocalCatalogField(out, "capabilities", persistedModel.capabilities);
  assignLocalCatalogField(out, "capabilityOverrides", persistedModel.capabilityOverrides);
  assignLocalCatalogField(out, "compat", persistedModel.compat);
  return out;
}

export function buildOptionalBearerHeaders(
  token: string | null | undefined
): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function buildNamedOpenAiStyleHeaders(
  provider: string,
  token: string | null | undefined
): Record<string, string> {
  const headers = buildOptionalBearerHeaders(token);

  if (provider === "reka" && token) {
    headers["X-Api-Key"] = token;
  }

  return headers;
}
