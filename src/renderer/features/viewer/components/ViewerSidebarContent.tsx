import {
  Bookmark,
  FileCheck,
  FileText,
  Layers,
  Paperclip,
  Search,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { IOutlineItem, ISignatureRecord, LeftSidebarSection } from '@shared/domain';
import {
  Badge,
  EmptyState,
  ListItem,
  Panel,
  SearchField,
  Spinner,
  Switch,
} from '@renderer/design-system';
import { useViewerStore } from '../store';
import { PdfThumbnailItem } from './PdfThumbnailItem';

export interface IViewerSidebarContentProps {
  readonly section: LeftSidebarSection;
  readonly annotationsSlot?: ReactNode;
}

const MOCK_SIGNATURES = [
  {
    id: 'sig-1',
    signer: 'Elena Vance (VP Engineering)',
    status: 'Valid X.509 Timestamp',
    page: 3,
  },
  {
    id: 'sig-2',
    signer: 'Marcus Chen (Legal Counsel)',
    status: 'Valid SHA-256 Digest',
    page: 3,
  },
];

export function ViewerSidebarContent({
  section,
  annotationsSlot,
}: IViewerSidebarContentProps): JSX.Element {
  const {
    tabs,
    activeTabId,
    pdfjsSessionIds,
    searchQuery,
    searchResults,
    searching,
    setCurrentPage,
    setSearchQuery,
    toggleLayerVisibility,
  } = useViewerStore();

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const isPdfjsBacked = activeTab ? Boolean(pdfjsSessionIds[activeTab.id]) : false;
  const [realSignatures, setRealSignatures] = useState<readonly ISignatureRecord[]>([]);

  useEffect(() => {
    const filePath = activeTab?.filePath;
    if (section !== 'signatures' || !isPdfjsBacked || !activeTab || !filePath || !window.pdfStudio?.security) {
      return;
    }
    let cancelled = false;
    void window.pdfStudio.security
      .listSignatures({ documentId: activeTab.id, filePath })
      .then((res) => {
        if (!cancelled && res.ok) {
          setRealSignatures(res.value);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, isPdfjsBacked, section]);

  if (section === 'annotations') {
    return <>{annotationsSlot}</>;
  }

  if (!activeTab) {
    return (
      <div className="p-3">
        <EmptyState title="No document" description="Open a PDF to inspect its structure." />
      </div>
    );
  }

  switch (section) {
    case 'thumbnails':
      return (
        <>
          <Panel.Header title="Thumbnails" subtitle={`${activeTab.pageCount} pages`} />
          <div className="space-y-2 p-2.5">
            {activeTab.pages.map((page) =>
              isPdfjsBacked ? (
                <PdfThumbnailItem
                  key={page.pageNumber}
                  sessionId={activeTab.id}
                  pageNumber={page.pageNumber}
                  selected={page.pageNumber === activeTab.currentPage}
                  onSelect={setCurrentPage}
                />
              ) : (
                <ListItem
                  key={page.pageNumber}
                  title={`Page ${page.pageNumber}`}
                  subtitle={page.title}
                  selected={page.pageNumber === activeTab.currentPage}
                  leading={<FileText size={14} />}
                  onClick={() => setCurrentPage(page.pageNumber)}
                />
              ),
            )}
          </div>
        </>
      );

    case 'outline':
      return (
        <>
          <Panel.Header title="Outline & Bookmarks" subtitle={`${activeTab.outline.length} top items`} />
          <div className="space-y-1 p-2.5">
            {activeTab.outline.length === 0 ? (
              <EmptyState title="No outline" description="This PDF does not include bookmarks." />
            ) : (
              renderOutlineNodes(activeTab.outline, activeTab.currentPage, setCurrentPage, 0)
            )}
          </div>
        </>
      );

    case 'attachments':
      return (
        <>
          <Panel.Header title="Attachments" subtitle={`${activeTab.attachments.length} embedded`} />
          <div className="space-y-1 p-2.5">
            {activeTab.attachments.length === 0 ? (
              <EmptyState title="No attachments" description="This PDF contains no embedded files." />
            ) : (
              activeTab.attachments.map((att) => (
                <ListItem
                  key={att.id}
                  title={att.name}
                  subtitle={`${att.sizeLabel} • ${att.mimeType}`}
                  leading={<Paperclip size={14} />}
                />
              ))
            )}
          </div>
        </>
      );

    case 'layers':
      return (
        <>
          <Panel.Header title="Layers" subtitle="Optional Content Groups" />
          <div className="space-y-2 p-3">
            {activeTab.layers.map((layer) => (
              <div
                key={layer.id}
                className="flex items-center justify-between rounded-control border border-default bg-surface px-2.5 py-2 text-sm"
              >
                <span className="inline-flex items-center gap-2 truncate text-primary">
                  <Layers size={14} aria-hidden="true" />
                  {layer.name}
                </span>
                <Switch
                  size="sm"
                  checked={layer.visible}
                  aria-label={`Toggle ${layer.name}`}
                  onCheckedChange={() => toggleLayerVisibility(layer.id)}
                />
              </div>
            ))}
          </div>
        </>
      );

    case 'search':
      return (
        <>
          <Panel.Header
            title="Search Results"
            subtitle={searching ? 'Searching...' : `${searchResults.length} matches`}
          />
          <div className="space-y-2.5 p-2.5">
            <SearchField
              value={searchQuery}
              onValueChange={setSearchQuery}
              placeholder="Find in document..."
            />
            {searching ? (
              <div className="flex items-center justify-center py-6">
                <Spinner size="sm" tone="accent" />
              </div>
            ) : searchQuery.trim().length === 0 ? (
              <EmptyState
                icon={<Search size={18} />}
                title="Search document"
                description="Type a keyword to search across all pages."
              />
            ) : searchResults.length === 0 ? (
              <EmptyState title="No matches" description={`Nothing found for "${searchQuery}".`} />
            ) : (
              <div className="space-y-1">
                {searchResults.map((hit) => (
                  <ListItem
                    key={hit.id}
                    title={`Page ${hit.pageNumber}`}
                    subtitle={hit.snippet}
                    onClick={() => setCurrentPage(hit.pageNumber)}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      );

    case 'signatures':
      return (
        <>
          <Panel.Header title="Signatures" subtitle="Certificate validation" />
          <div className="space-y-2 p-2.5">
            {isPdfjsBacked ? (
              realSignatures.length === 0 ? (
                <EmptyState
                  title="No digital signatures"
                  description="Use Fill & Sign to add a visual or X.509 certificate signature."
                />
              ) : (
                realSignatures.map((sig) => (
                  <ListItem
                    key={sig.id}
                    title={sig.signerName}
                    subtitle={sig.reason}
                    leading={<FileCheck size={14} />}
                    trailing={
                      <Badge variant={sig.valid ? 'accent' : 'outline'}>
                        {sig.valid ? 'Valid' : 'Invalid'}
                      </Badge>
                    }
                  />
                ))
              )
            ) : (
              MOCK_SIGNATURES.map((sig) => (
                <ListItem
                  key={sig.id}
                  title={sig.signer}
                  subtitle={`Page ${sig.page} • ${sig.status}`}
                  leading={<FileCheck size={14} />}
                  trailing={<Badge variant="subtle">Valid</Badge>}
                  onClick={() => setCurrentPage(sig.page)}
                />
              ))
            )}
          </div>
        </>
      );
  }
}

function renderOutlineNodes(
  items: readonly IOutlineItem[],
  currentPage: number,
  onSelect: (pageNumber: number) => void,
  depth: number,
): ReactNode {
  return items.map((item) => (
    <div key={item.id} style={{ paddingLeft: depth * 12 }}>
      <ListItem
        title={item.title}
        subtitle={`Page ${item.pageNumber}`}
        selected={item.pageNumber === currentPage}
        leading={<Bookmark size={14} />}
        onClick={() => onSelect(item.pageNumber)}
      />
      {item.children && item.children.length > 0
        ? renderOutlineNodes(item.children, currentPage, onSelect, depth + 1)
        : null}
    </div>
  ));
}
