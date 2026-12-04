import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View
} from "react-native";
import type {
  CommunicationQueueKey,
  CorrespondenceChannelSummary,
  CorrespondenceMessageItem,
  CorrespondenceProviderHealth,
  CorrespondenceTemplateItem,
  CorrespondenceThreadItem
} from "../domain/models";
import {
  hasCorrespondenceDeskAccess,
  hasServerCapability,
  type AuthorizationSnapshot
} from "../security/capabilities";
import { services } from "../services";
import { breakpoints, colors, radius, spacing } from "../theme/tokens";

export interface CorrespondenceCapabilityMatrix {
  hasDeskAccess: boolean;
  canView: boolean;
  canReply: boolean;
  canAssign: boolean;
  canClose: boolean;
}

export function resolveCorrespondenceCapabilityState(
  snapshot: AuthorizationSnapshot | null | undefined
): CorrespondenceCapabilityMatrix {
  if (
    !snapshot ||
    snapshot.status !== "authorized" ||
    snapshot.source !== "server"
  ) {
    return {
      hasDeskAccess: false,
      canView: false,
      canReply: false,
      canAssign: false,
      canClose: false
    };
  }

  return {
    hasDeskAccess: hasCorrespondenceDeskAccess(snapshot),
    canView: hasServerCapability(snapshot, "communications.view"),
    canReply: hasServerCapability(snapshot, "communications.reply"),
    canAssign: hasServerCapability(snapshot, "communications.assign"),
    canClose: hasServerCapability(snapshot, "communications.close")
  };
}

const QUEUE_FILTERS: readonly ("all" | CommunicationQueueKey)[] = [
  "all",
  "newsroom",
  "tips",
  "corrections",
  "advertising",
  "subscriptions",
  "support",
  "privacy",
  "press"
];

const STATUS_FILTERS: readonly ("all" | "open" | "assigned" | "pending" | "closed")[] = [
  "all",
  "open",
  "assigned",
  "pending",
  "closed"
];

export interface StudioCorrespondenceDeskViewProps {
  channels: CorrespondenceChannelSummary[];
  threads: CorrespondenceThreadItem[];
  messages: CorrespondenceMessageItem[];
  templates: CorrespondenceTemplateItem[];
  providerHealth: CorrespondenceProviderHealth | null;
  snapshot: AuthorizationSnapshot | null;
  selectedThreadId: string | null;
  queueFilter: string;
  statusFilter: string;
  loading?: boolean;
  loadingMessages?: boolean;
  error?: string | null;
  feedbackMessage?: string | null;
  actionErrorMessage?: string | null;
  onSelectThread: (threadId: string) => void;
  onChangeQueueFilter: (queueKey: string) => void;
  onChangeStatusFilter: (status: string) => void;
  onAssignToSelf?: (threadId: string) => Promise<void> | void;
  onCloseThread?: (threadId: string) => Promise<void> | void;
  onSendReply?: (input: {
    threadId: string;
    bodyText: string;
    subject?: string | null;
  }) => Promise<void> | void;
  onRefresh?: () => void;
}

export function StudioCorrespondenceDeskView({
  channels,
  threads,
  messages,
  templates,
  providerHealth,
  snapshot,
  selectedThreadId,
  queueFilter,
  statusFilter,
  loading = false,
  loadingMessages = false,
  error = null,
  feedbackMessage = null,
  actionErrorMessage = null,
  onSelectThread,
  onChangeQueueFilter,
  onChangeStatusFilter,
  onAssignToSelf,
  onCloseThread,
  onSendReply,
  onRefresh
}: StudioCorrespondenceDeskViewProps) {
  const { width } = useWindowDimensions();
  const [responsiveReady, setResponsiveReady] = useState(Platform.OS !== "web");
  useEffect(() => {
    if (Platform.OS === "web") setResponsiveReady(true);
  }, []);
  const isWide = (responsiveReady ? width : 1280) >= breakpoints.desktop;

  const capMatrix = useMemo(
    () => resolveCorrespondenceCapabilityState(snapshot),
    [snapshot]
  );

  const selectedThread = useMemo(() => {
    if (!selectedThreadId) return threads[0] ?? null;
    return threads.find((t) => t.id === selectedThreadId) ?? threads[0] ?? null;
  }, [threads, selectedThreadId]);

  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [submitting, setSubmitting] = useState<"reply" | "assign" | "close" | null>(
    null
  );

  useEffect(() => {
    setReplySubject("");
    setReplyBody("");
  }, [selectedThread?.id]);

  if (!capMatrix.hasDeskAccess) {
    return (
      <View style={styles.card} testID="correspondence-unauthorized-card">
        <Text style={styles.title}>External Correspondence Unavailable</Text>
        <Text style={styles.muted}>
          Your active Newsroom authority does not grant external correspondence
          capabilities (communications.view / communications.reply).
        </Text>
      </View>
    );
  }

  const handleApplyTemplate = (template: CorrespondenceTemplateItem) => {
    if (!replySubject.trim() && template.subjectTemplate) {
      setReplySubject(template.subjectTemplate);
    }
    setReplyBody((prev) =>
      prev.trim()
        ? `${prev.trim()}\n\n${template.bodyTextTemplate}`
        : template.bodyTextTemplate
    );
  };

  const handleSend = async () => {
    if (!selectedThread || !onSendReply || !replyBody.trim()) return;
    try {
      setSubmitting("reply");
      await onSendReply({
        threadId: selectedThread.id,
        bodyText: replyBody.trim(),
        subject: replySubject.trim() || null
      });
      setReplyBody("");
      setReplySubject("");
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <View style={styles.root} testID="studio-correspondence-desk-view">
      {/* Header & Provider Health Bar */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>
              COM-01 • EXTERNAL CORRESPONDENCE & TRANSPORTS
            </Text>
            <Text style={styles.title}>
              External Correspondence Desk (Cloudflare + Resend + Brevo)
            </Text>
            <Text style={styles.muted}>
              Manage inbound reader tips, corrections, commercial, support, and privacy
              queues via verified server-side transports. Replies dispatch exclusively
              through Resend with opaque reply tokens.
            </Text>
          </View>
          {onRefresh && (
            <Pressable
              style={styles.secondaryBtn}
              onPress={onRefresh}
              testID="correspondence-refresh-button"
            >
              <Text style={styles.secondaryBtnText}>Refresh</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.healthRow}>
          <HealthBadge
            label="Resend Reply Transport"
            ready={Boolean(
              providerHealth?.resend.configured &&
                providerHealth?.resend.senderConfigured
            )}
            detail={
              providerHealth
                ? `API:${providerHealth.resend.configured ? "OK" : "OFF"} · Sender:${providerHealth.resend.senderConfigured ? "OK" : "OFF"} · Webhook:${providerHealth.resend.webhookVerificationConfigured ? "OK" : "OFF"}`
                : "Unavailable"
            }
          />
          <HealthBadge
            label="Cloudflare Inbound HMAC"
            ready={Boolean(providerHealth?.cloudflareInbound.configured)}
            detail={
              providerHealth?.cloudflareInbound.configured
                ? "Webhook Secret Ready"
                : "Unconfigured"
            }
          />
          <HealthBadge
            label="Brevo Campaign Dispatch"
            ready={Boolean(
              providerHealth?.brevo.configured &&
                providerHealth?.brevo.senderConfigured
            )}
            detail={
              providerHealth
                ? `API:${providerHealth.brevo.configured ? "OK" : "OFF"} · Sender:${providerHealth.brevo.senderConfigured ? "OK" : "OFF"} · Lists:${providerHealth.brevo.newsletterListConfigured ? "OK" : "PARTIAL"}`
                : "Unavailable"
            }
          />
          <HealthBadge
            label="Canonical Channels"
            ready={channels.length > 0}
            detail={`${channels.length} registered`}
          />
        </View>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      {actionErrorMessage && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{actionErrorMessage}</Text>
        </View>
      )}
      {feedbackMessage && (
        <View style={styles.feedbackBanner}>
          <Text style={styles.feedbackText}>{feedbackMessage}</Text>
        </View>
      )}

      {/* Queue & Status Filters */}
      <View style={styles.card}>
        <Text style={styles.filterLabel}>Queue</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRow}>
            {QUEUE_FILTERS.map((q) => {
              const active = queueFilter === q;
              return (
                <Pressable
                  key={q}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => onChangeQueueFilter(q)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {q.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <Text style={styles.filterLabel}>Thread Status</Text>
        <View style={styles.chipRow}>
          {STATUS_FILTERS.map((st) => {
            const active = statusFilter === st;
            return (
              <Pressable
                key={st}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => onChangeStatusFilter(st)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {st.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Master-Detail Split */}
      <View style={[styles.split, isWide && styles.splitWide]}>
        <View style={[styles.card, isWide && styles.listPane]}>
          <Text style={styles.sectionTitle}>
            Threads ({threads.length})
          </Text>
          {loading ? (
            <Text style={styles.muted}>Loading correspondence threads…</Text>
          ) : threads.length === 0 ? (
            <Text style={styles.muted}>
              No external correspondence threads match the active filter.
            </Text>
          ) : (
            threads.map((thread) => {
              const selected = selectedThread?.id === thread.id;
              return (
                <Pressable
                  key={thread.id}
                  style={[styles.threadRow, selected && styles.threadRowSelected]}
                  onPress={() => onSelectThread(thread.id)}
                  testID={`correspondence-thread-${thread.id}`}
                >
                  <View style={styles.threadTop}>
                    <Text style={styles.queuePill}>
                      {thread.queueKey.toUpperCase()}
                    </Text>
                    <Text style={styles.statusPill}>
                      {thread.status.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.threadSubject}>{thread.subject}</Text>
                  <Text style={styles.threadMeta}>
                    {thread.contactName || thread.contactEmail || "External Contact"} ·{" "}
                    {thread.priority.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })
          )}
        </View>

        <View style={[styles.card, isWide && styles.detailPane]}>
          {!selectedThread ? (
            <Text style={styles.muted}>
              Select a correspondence thread to inspect messages and reply.
            </Text>
          ) : (
            <View style={styles.detailBody}>
              <View style={styles.detailHeader}>
                <View style={styles.headerCopy}>
                  <Text style={styles.eyebrow}>
                    QUEUE: {selectedThread.queueKey.toUpperCase()} ·{" "}
                    {selectedThread.status.toUpperCase()}
                  </Text>
                  <Text style={styles.sectionTitle}>{selectedThread.subject}</Text>
                  <Text style={styles.muted}>
                    Contact:{" "}
                    {selectedThread.contactName
                      ? `${selectedThread.contactName} (${selectedThread.contactEmail || "masked"})`
                      : selectedThread.contactEmail || "Masked"}
                  </Text>
                </View>
                <View style={styles.actionRow}>
                  {capMatrix.canAssign &&
                    snapshot?.staffProfileId &&
                    onAssignToSelf && (
                      <Pressable
                        style={styles.secondaryBtn}
                        disabled={submitting !== null}
                        onPress={async () => {
                          setSubmitting("assign");
                          try {
                            await onAssignToSelf(selectedThread.id);
                          } finally {
                            setSubmitting(null);
                          }
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>
                          {submitting === "assign" ? "Assigning..." : "Assign to Me"}
                        </Text>
                      </Pressable>
                    )}
                  {capMatrix.canClose &&
                    selectedThread.status !== "closed" &&
                    onCloseThread && (
                      <Pressable
                        style={styles.dangerBtn}
                        disabled={submitting !== null}
                        onPress={async () => {
                          setSubmitting("close");
                          try {
                            await onCloseThread(selectedThread.id);
                          } finally {
                            setSubmitting(null);
                          }
                        }}
                      >
                        <Text style={styles.dangerBtnText}>
                          {submitting === "close" ? "Closing..." : "Close Thread"}
                        </Text>
                      </Pressable>
                    )}
                </View>
              </View>

              <View style={styles.timeline}>
                {loadingMessages ? (
                  <Text style={styles.muted}>Loading messages…</Text>
                ) : messages.length === 0 ? (
                  <Text style={styles.muted}>
                    No messages recorded in this thread yet.
                  </Text>
                ) : (
                  messages.map((msg) => (
                    <View
                      key={msg.id}
                      style={[
                        styles.messageCard,
                        msg.direction === "outbound" && styles.outboundCard
                      ]}
                    >
                      <View style={styles.threadTop}>
                        <Text style={styles.queuePill}>
                          {msg.direction.toUpperCase()} ·{" "}
                          {(msg.provider || "internal").toUpperCase()}
                        </Text>
                        <Text style={styles.statusPill}>
                          {msg.status.toUpperCase()}
                        </Text>
                      </View>
                      {!!msg.subject && (
                        <Text style={styles.msgSubject}>{msg.subject}</Text>
                      )}
                      <Text style={styles.msgBody}>
                        {msg.bodyText || "(empty message body)"}
                      </Text>
                      <Text style={styles.threadMeta}>
                        {msg.senderEmail ? `From: ${msg.senderEmail} · ` : ""}
                        {msg.sentAt || msg.createdAt}
                      </Text>
                    </View>
                  ))
                )}
              </View>

              {capMatrix.canReply && selectedThread.status !== "closed" ? (
                <View style={styles.replyBox}>
                  <Text style={styles.filterLabel}>
                    Dispatch Reply via Resend
                  </Text>
                  {templates.length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.chipRow}>
                        {templates.map((tpl) => (
                          <Pressable
                            key={tpl.id}
                            style={styles.templateBtn}
                            onPress={() => handleApplyTemplate(tpl)}
                          >
                            <Text style={styles.templateBtnText}>
                              + {tpl.name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </ScrollView>
                  )}
                  <TextInput
                    style={styles.input}
                    value={replySubject}
                    onChangeText={setReplySubject}
                    placeholder={`Re: ${selectedThread.subject}`}
                  />
                  <TextInput
                    style={[styles.input, styles.textarea]}
                    multiline
                    value={replyBody}
                    onChangeText={setReplyBody}
                    placeholder="Write an official HealthTimes correspondence reply..."
                  />
                  <Pressable
                    style={[
                      styles.primaryBtn,
                      (!replyBody.trim() || submitting !== null) &&
                        styles.btnDisabled
                    ]}
                    disabled={!replyBody.trim() || submitting !== null}
                    onPress={() => void handleSend()}
                    testID="correspondence-send-reply-button"
                  >
                    <Text style={styles.primaryBtnText}>
                      {submitting === "reply"
                        ? "Sending via Resend..."
                        : "Send Reply via Resend"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.muted}>
                  {selectedThread.status === "closed"
                    ? "Thread is closed; replies are locked."
                    : "Read-only view (communications.reply required to dispatch replies)."}
                </Text>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function HealthBadge({
  label,
  ready,
  detail
}: {
  label: string;
  ready: boolean;
  detail: string;
}) {
  return (
    <View style={[styles.healthCard, ready ? styles.healthOk : styles.healthPending]}>
      <Text style={styles.healthTitle}>{label}</Text>
      <Text style={styles.healthState}>{ready ? "READY" : "UNCONFIGURED"}</Text>
      <Text style={styles.healthDetail}>{detail}</Text>
    </View>
  );
}

export function StudioCorrespondenceDesk() {
  const [snapshot, setSnapshot] = useState<AuthorizationSnapshot | null>(null);
  const [channels, setChannels] = useState<CorrespondenceChannelSummary[]>([]);
  const [threads, setThreads] = useState<CorrespondenceThreadItem[]>([]);
  const [messages, setMessages] = useState<CorrespondenceMessageItem[]>([]);
  const [templates, setTemplates] = useState<CorrespondenceTemplateItem[]>([]);
  const [providerHealth, setProviderHealth] =
    useState<CorrespondenceProviderHealth | null>(null);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [queueFilter, setQueueFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);

  const correspondence = services.newsroomCorrespondence;

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await services.authorization.getSnapshot();
      setSnapshot(snap);
      const cap = resolveCorrespondenceCapabilityState(snap);
      if (!cap.hasDeskAccess || !correspondence) {
        setThreads([]);
        setLoading(false);
        return;
      }

      const [loadedChannels, loadedThreads, loadedTemplates, loadedHealth] =
        await Promise.all([
          correspondence.listChannels(),
          correspondence.listThreads({
            queueKey: queueFilter === "all" ? null : queueFilter,
            status: statusFilter === "all" ? null : statusFilter,
            limit: 60
          }),
          correspondence.listTemplates(),
          correspondence.getProviderHealth().catch(() => null)
        ]);

      setChannels(loadedChannels);
      setThreads(loadedThreads);
      setTemplates(loadedTemplates);
      setProviderHealth(loadedHealth);
      setSelectedThreadId((prev) => {
        if (prev && loadedThreads.some((t) => t.id === prev)) return prev;
        return loadedThreads[0]?.id ?? null;
      });
    } catch (err: any) {
      setError(err?.message || "Failed to load correspondence desk.");
    } finally {
      setLoading(false);
    }
  }, [correspondence, queueFilter, statusFilter]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!correspondence || !selectedThreadId) {
      setMessages([]);
      return;
    }
    let active = true;
    setLoadingMessages(true);
    correspondence
      .listMessages(selectedThreadId)
      .then((rows) => {
        if (active) setMessages(rows);
      })
      .catch((err: any) => {
        if (active) {
          setActionErrorMessage(err?.message || "Failed to load messages.");
        }
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });
    return () => {
      active = false;
    };
  }, [correspondence, selectedThreadId]);

  const handleAssignToSelf = useCallback(
    async (threadId: string) => {
      if (!correspondence || !snapshot?.staffProfileId) return;
      setActionErrorMessage(null);
      setFeedbackMessage(null);
      try {
        await correspondence.assignThread(threadId, snapshot.staffProfileId);
        setFeedbackMessage("Thread assigned to you.");
        await loadWorkspace();
      } catch (err: any) {
        setActionErrorMessage(err?.message || "Failed to assign thread.");
      }
    },
    [correspondence, snapshot?.staffProfileId, loadWorkspace]
  );

  const handleCloseThread = useCallback(
    async (threadId: string) => {
      if (!correspondence) return;
      setActionErrorMessage(null);
      setFeedbackMessage(null);
      try {
        await correspondence.closeThread(threadId);
        setFeedbackMessage("Correspondence thread closed.");
        await loadWorkspace();
      } catch (err: any) {
        setActionErrorMessage(err?.message || "Failed to close thread.");
      }
    },
    [correspondence, loadWorkspace]
  );

  const handleSendReply = useCallback(
    async (input: {
      threadId: string;
      bodyText: string;
      subject?: string | null;
    }) => {
      if (!correspondence) return;
      setActionErrorMessage(null);
      setFeedbackMessage(null);
      try {
        const result = await correspondence.sendReply(input);
        setFeedbackMessage(
          `Reply dispatched via ${result.provider} (${result.providerMessageId}).`
        );
        const rows = await correspondence.listMessages(input.threadId);
        setMessages(rows);
        await loadWorkspace();
      } catch (err: any) {
        setActionErrorMessage(err?.message || "Failed to dispatch reply.");
      }
    },
    [correspondence, loadWorkspace]
  );

  return (
    <StudioCorrespondenceDeskView
      channels={channels}
      threads={threads}
      messages={messages}
      templates={templates}
      providerHealth={providerHealth}
      snapshot={snapshot}
      selectedThreadId={selectedThreadId}
      queueFilter={queueFilter}
      statusFilter={statusFilter}
      loading={loading}
      loadingMessages={loadingMessages}
      error={error}
      feedbackMessage={feedbackMessage}
      actionErrorMessage={actionErrorMessage}
      onSelectThread={setSelectedThreadId}
      onChangeQueueFilter={setQueueFilter}
      onChangeStatusFilter={setStatusFilter}
      onAssignToSelf={handleAssignToSelf}
      onCloseThread={handleCloseThread}
      onSendReply={handleSendReply}
      onRefresh={() => void loadWorkspace()}
    />
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
    flexWrap: "wrap"
  },
  headerCopy: { flex: 1, minWidth: 240, gap: 4 },
  eyebrow: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.blue,
    letterSpacing: 0.5
  },
  title: { fontSize: 18, fontWeight: "900", color: colors.ink },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: colors.ink },
  muted: { fontSize: 12, lineHeight: 18, color: colors.inkMuted },
  healthRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  healthCard: {
    flex: 1,
    minWidth: 180,
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: 2
  },
  healthOk: { backgroundColor: "#ECFDF5", borderColor: "#6EE7B7" },
  healthPending: { backgroundColor: "#FFFBEB", borderColor: "#FCD34D" },
  healthTitle: { fontSize: 11, fontWeight: "900", color: colors.ink },
  healthState: { fontSize: 11, fontWeight: "900", color: colors.blue },
  healthDetail: { fontSize: 11, color: colors.inkMuted },
  filterLabel: { fontSize: 11, fontWeight: "900", color: colors.ink },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#F8FAFC"
  },
  chipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { fontSize: 11, fontWeight: "800", color: colors.ink },
  chipTextActive: { color: "#FFFFFF" },
  split: { flexDirection: "column", gap: spacing.lg },
  splitWide: { flexDirection: "row", alignItems: "flex-start" },
  listPane: { flex: 1, minWidth: 300 },
  detailPane: { flex: 1.5, minWidth: 360 },
  threadRow: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: 4,
    backgroundColor: "#F8FAFC"
  },
  threadRowSelected: {
    backgroundColor: "#EFF6FF",
    borderColor: colors.blue,
    borderWidth: 1.5
  },
  threadTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.xs
  },
  queuePill: { fontSize: 10, fontWeight: "900", color: colors.blue },
  statusPill: { fontSize: 10, fontWeight: "900", color: colors.inkMuted },
  threadSubject: { fontSize: 13, fontWeight: "900", color: colors.ink },
  threadMeta: { fontSize: 11, color: colors.inkMuted },
  detailBody: { gap: spacing.md },
  detailHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  actionRow: { flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" },
  timeline: { gap: spacing.sm },
  messageCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: 4,
    backgroundColor: "#F8FAFC"
  },
  outboundCard: { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" },
  msgSubject: { fontSize: 12, fontWeight: "800", color: colors.ink },
  msgBody: { fontSize: 13, lineHeight: 19, color: colors.ink },
  replyBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.sm
  },
  templateBtn: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "#F1F5F9"
  },
  templateBtnText: { fontSize: 11, fontWeight: "700", color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.ink,
    backgroundColor: "#FFFFFF"
  },
  textarea: { minHeight: 96, textAlignVertical: "top" },
  primaryBtn: {
    backgroundColor: colors.blue,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    alignSelf: "flex-start"
  },
  primaryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF"
  },
  secondaryBtnText: { fontSize: 12, fontWeight: "800", color: colors.ink },
  dangerBtn: {
    backgroundColor: "#B91C1C",
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8
  },
  dangerBtnText: { fontSize: 12, fontWeight: "800", color: "#FFFFFF" },
  btnDisabled: { opacity: 0.5 },
  errorBanner: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: radius.sm,
    padding: spacing.md
  },
  errorText: { fontSize: 12, fontWeight: "700", color: "#991B1B" },
  feedbackBanner: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: radius.sm,
    padding: spacing.md
  },
  feedbackText: { fontSize: 12, fontWeight: "700", color: "#065F46" }
});
