import { requireTenantModule } from "@/lib/admin-context";
import {
  AiGatewayError,
  generateWithFallback,
  type ChatMessage,
} from "@/lib/ai-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { tenantId } = await requireTenantModule("ai");
    const body = (await request.json()) as {
      messages?: unknown;
      temperature?: unknown;
      max_tokens?: unknown;
    };
    if (!Array.isArray(body.messages) || !body.messages.length) {
      return openAiError("messages is required", "invalid_request_error", 400);
    }
    const messages = body.messages
      .slice(-40)
      .map((item): ChatMessage | null => {
        if (!item || typeof item !== "object") return null;
        const message = item as Record<string, unknown>;
        if (
          !["system", "user", "assistant"].includes(String(message.role)) ||
          typeof message.content !== "string"
        ) {
          return null;
        }
        return {
          role: message.role as ChatMessage["role"],
          content: message.content.slice(0, 20000),
        };
      })
      .filter((item): item is ChatMessage => item !== null);
    if (!messages.length) {
      return openAiError("messages must contain valid text content", "invalid_request_error", 400);
    }
    const result = await generateWithFallback(tenantId, messages, {
      temperature:
        typeof body.temperature === "number"
          ? Math.min(2, Math.max(0, body.temperature))
          : undefined,
      maxTokens:
        typeof body.max_tokens === "number"
          ? Math.min(4000, Math.max(1, Math.trunc(body.max_tokens)))
          : undefined,
    });
    return Response.json({
      id: `chatcmpl-${crypto.randomUUID()}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model: result.model,
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: result.content },
          finish_reason: "stop",
        },
      ],
      provider: result.provider,
    });
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return openAiError(error.message, error.code, 502);
    }
    console.error("OpenAI-compatible gateway failed", error);
    return openAiError("Internal gateway error", "server_error", 500);
  }
}

function openAiError(message: string, code: string, status: number) {
  return Response.json(
    {
      error: {
        message,
        type: "ai_gateway_error",
        code,
      },
    },
    { status },
  );
}
