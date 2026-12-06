import type { IAnnotationGeometry } from '@shared/domain';

export interface IReviewSyncMessage {
  readonly kind: 'sync-annotations';
  readonly senderId: string;
  readonly documentId: string;
  readonly annotations: readonly IAnnotationGeometry[];
}

export interface IReviewSyncProvider {
  readonly peerId: string;
  readonly connected: boolean;
  connect(documentId: string, onRemoteUpdate: (annotations: readonly IAnnotationGeometry[]) => void): void;
  publish(documentId: string, annotations: readonly IAnnotationGeometry[]): void;
  disconnect(): void;
}

/**
 * Optional local real-time review sync channel (CRDT-style merge-by-ID) over BroadcastChannel,
 * keeping Yjs or WebSocket adapters cleanly swappable behind IReviewSyncProvider.
 */
export class BroadcastReviewSyncProvider implements IReviewSyncProvider {
  public readonly peerId = `peer-${Math.random().toString(36).slice(2, 8)}`;
  private channel: BroadcastChannel | null = null;
  private activeDocumentId: string | null = null;

  public get connected(): boolean {
    return this.channel !== null;
  }

  public connect(
    documentId: string,
    onRemoteUpdate: (annotations: readonly IAnnotationGeometry[]) => void,
  ): void {
    this.disconnect();
    this.activeDocumentId = documentId;
    if (typeof BroadcastChannel === 'undefined') {
      return;
    }
    const channel = new BroadcastChannel(`pdf-studio-review:${documentId}`);
    channel.onmessage = (event: MessageEvent<IReviewSyncMessage>) => {
      const msg = event.data;
      if (
        msg &&
        msg.kind === 'sync-annotations' &&
        msg.senderId !== this.peerId &&
        msg.documentId === this.activeDocumentId &&
        Array.isArray(msg.annotations)
      ) {
        onRemoteUpdate(msg.annotations);
      }
    };
    this.channel = channel;
  }

  public publish(documentId: string, annotations: readonly IAnnotationGeometry[]): void {
    if (!this.channel || documentId !== this.activeDocumentId) {
      return;
    }
    const payload: IReviewSyncMessage = {
      kind: 'sync-annotations',
      senderId: this.peerId,
      documentId,
      annotations,
    };
    this.channel.postMessage(payload);
  }

  public disconnect(): void {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.activeDocumentId = null;
  }
}
