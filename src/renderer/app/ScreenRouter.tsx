import type { ReactNode } from 'react';
import type { AppMode, AppScreenId, IBoundingBox, IPageMetrics } from '@shared/domain';
import { useRendererServices, useTheme } from './providers';
import { AccessibilityScreen } from '@renderer/features/accessibility';
import { useAiStore } from '@renderer/features/ai';
import { ActionWizardScreen } from '@renderer/features/automation';
import { CompareScreen } from '@renderer/features/compare';
import {
  ConvertToPdfScreen,
  ExportScreen,
  OptimizeScreen,
  PortfolioScreen,
  WebCaptureScreen,
} from '@renderer/features/convert';
import { FlashcardsScreen, ScholarToolsScreen } from '@renderer/features/flashcards';
import { FormBuilderScreen } from '@renderer/features/forms';
import { LibraryScreen } from '@renderer/features/library';
import { MeasureScreen } from '@renderer/features/measure';
import { OcrScreen } from '@renderer/features/ocr';
import { MergeScreen, OrganizePagesScreen } from '@renderer/features/organize';
import { PluginManagerScreen } from '@renderer/features/plugins';
import { PreflightScreen } from '@renderer/features/preflight';
import { PrintProductionScreen } from '@renderer/features/print';
import { ProtectScreen, RedactScreen } from '@renderer/features/security';
import { SettingsScreen } from '@renderer/features/settings';
import { FillSignScreen, RequestSignaturesScreen } from '@renderer/features/signatures';
import { AllToolsScreen } from '@renderer/features/tools';
import { VersionHistoryScreen } from '@renderer/features/versions';
import { mockDocumentService, useViewerStore, ViewerCanvas } from '@renderer/features/viewer';

export interface IScreenRouterProps {
  readonly screen: AppScreenId;
  readonly mode: AppMode;
  readonly splitView: boolean;
  readonly onNavigate: (screen: AppScreenId) => void;
  readonly onToggleSplitView: () => void;
  readonly onMarkEdited?: () => void;
  readonly floatingToolbar: ReactNode;
  readonly onCaptureTextSelection?: (
    text: string,
    pageNumber: number,
    screenRects: readonly IBoundingBox[],
    metrics: IPageMetrics,
    scale: number,
  ) => void;
  readonly renderPageOverlay?: (
    documentId: string,
    metrics: IPageMetrics,
    scale: number,
  ) => ReactNode;
}

export function ScreenRouter({
  screen,
  mode,
  splitView,
  onNavigate,
  onToggleSplitView,
  onMarkEdited,
  floatingToolbar,
  onCaptureTextSelection,
  renderPageOverlay,
}: IScreenRouterProps): JSX.Element {
  const { toolRegistry, shortcutRegistry } = useRendererServices();
  const { preference, setTheme } = useTheme();
  const { providerConfig, setProviderConfig } = useAiStore();
  const {
    tabs,
    activeTabId,
    pdfjsSessionIds,
    recents,
    openTab,
    openFilePath,
    openDroppedFiles,
    openFromDialog,
  } = useViewerStore();

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const isRealPdf = activeTab ? Boolean(pdfjsSessionIds[activeTab.id]) : false;

  const backToViewer = (): void => onNavigate('viewer');

  const handleOpenDocument = (id: string): void => {
    void mockDocumentService.openDocument(id).then((res) => {
      if (res.ok) {
        openTab(res.value);
        onNavigate('viewer');
      }
    });
  };

  switch (screen) {
    case 'viewer':
      return (
        <ViewerCanvas
          mode={mode}
          splitView={splitView}
          onToggleSplitView={onToggleSplitView}
          onOpenLibrary={() => onNavigate('library')}
          onOpenAllTools={() => onNavigate('all-tools')}
          onMarkEdited={onMarkEdited}
          floatingToolbar={floatingToolbar}
          onCaptureTextSelection={onCaptureTextSelection}
          renderPageOverlay={renderPageOverlay}
        />
      );
    case 'library':
      return (
        <LibraryScreen
          documentService={mockDocumentService}
          recents={recents}
          onOpenDocumentId={handleOpenDocument}
          onOpenFilePath={(filePath) => {
            onNavigate('viewer');
            void openFilePath(filePath);
          }}
          onOpenFiles={(files) => {
            onNavigate('viewer');
            void openDroppedFiles(files);
          }}
          onOpenDialog={() => {
            onNavigate('viewer');
            void openFromDialog();
          }}
          onBack={backToViewer}
        />
      );
    case 'all-tools':
      return <AllToolsScreen registry={toolRegistry} onBack={backToViewer} />;
    case 'merge':
      return (
        <MergeScreen
          onBack={backToViewer}
          onOpenMergedFile={(filePath) => {
            onNavigate('viewer');
            void openFilePath(filePath);
          }}
        />
      );
    case 'organize':
      return (
        <OrganizePagesScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'compare':
      return (
        <CompareScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onBack={backToViewer}
        />
      );
    case 'redact':
      return (
        <RedactScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onOpenOutputFile={async (filePath) => {
            onNavigate('viewer');
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'protect':
      return (
        <ProtectScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onOpenOutputFile={async (filePath) => {
            onNavigate('viewer');
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'forms':
      return (
        <FormBuilderScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'fill-sign':
      return (
        <FillSignScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'request-signatures':
      return (
        <RequestSignaturesScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'ocr':
      return (
        <OcrScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'convert-to-pdf':
      return (
        <ConvertToPdfScreen
          onBack={backToViewer}
          onOpenConvertedFile={(filePath) => {
            onNavigate('viewer');
            void openFilePath(filePath);
          }}
        />
      );
    case 'optimize':
      return (
        <OptimizeScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onBack={backToViewer}
        />
      );
    case 'export':
      return (
        <ExportScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onBack={backToViewer}
        />
      );
    case 'web-capture':
      return (
        <WebCaptureScreen
          onBack={backToViewer}
          onOpenCapturedFile={(filePath) => {
            onNavigate('viewer');
            void openFilePath(filePath);
          }}
        />
      );
    case 'portfolio':
      return <PortfolioScreen onBack={backToViewer} />;
    case 'action-wizard':
      return (
        <ActionWizardScreen
          registry={toolRegistry}
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onOpenOutputFile={async (filePath) => {
            onNavigate('viewer');
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'accessibility':
      return (
        <AccessibilityScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'preflight':
      return (
        <PreflightScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'print':
      return (
        <PrintProductionScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onOpenOutputFile={async (filePath) => {
            onNavigate('viewer');
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'measure':
      return <MeasureScreen onBack={backToViewer} />;
    case 'flashcards':
      return (
        <FlashcardsScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onBack={backToViewer}
        />
      );
    case 'versions':
      return (
        <VersionHistoryScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onReloadFilePath={async (filePath) => {
            await openFilePath(filePath);
          }}
          onBack={backToViewer}
        />
      );
    case 'plugins':
      return <PluginManagerScreen onBack={backToViewer} />;
    case 'scholar':
      return (
        <ScholarToolsScreen
          activeTab={activeTab}
          isRealPdf={isRealPdf}
          onBack={backToViewer}
        />
      );
    case 'settings':
      return (
        <SettingsScreen
          themePreference={preference}
          onChangeTheme={(pref) => void setTheme(pref)}
          shortcutRegistry={shortcutRegistry}
          aiProvider={providerConfig.provider}
          aiModel={providerConfig.model}
          aiEndpoint={providerConfig.endpoint}
          aiApiKey={providerConfig.apiKey}
          onChangeAiConfig={(provider, model, endpoint, apiKey) =>
            setProviderConfig({ ...providerConfig, provider, model, endpoint, apiKey })
          }
          onBack={backToViewer}
        />
      );
  }
}
