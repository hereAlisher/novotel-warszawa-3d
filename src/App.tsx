import { AlertTriangle, Building2, RefreshCw } from 'lucide-react';
import {
  Component,
  Suspense,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { HudOverlay } from './components/HudOverlay';
import { LoaderScreen } from './components/LoaderScreen';
import { RoomDrawer } from './components/RoomDrawer';
import { HOTEL_META } from './data/hotelData';
import { WarsawCesiumScene } from './scene/WarsawCesiumScene';
import { useHotelStore } from './store/useHotelStore';

interface WebGLFallbackCardProps {
  message: string;
  onRetry: () => void;
  onOpenRooms: () => void;
}

function WebGLFallbackCard({
  message,
  onRetry,
  onOpenRooms,
}: WebGLFallbackCardProps) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-obsidian p-6">
      <section
        role="alert"
        className="w-full max-w-lg rounded-panel surface-glass border border-glass-border-amber shadow-panel p-8 space-y-6"
      >
        <header className="space-y-2 border-b border-glass-border pb-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-amber-glow">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>WebGL Viewport Unavailable</span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-primary">
            {HOTEL_META.name}
          </h1>
          <p className="text-xs font-mono text-ink-secondary">
            {HOTEL_META.address}
          </p>
        </header>

        <div className="space-y-3 text-sm text-ink-secondary leading-relaxed">
          <p>
            The interactive 3D Warsaw skyline could not initialize in this
            browser session. You can retry the WebGL renderer or continue
            exploring rooms, floor elevations, and reservations directly.
          </p>
          <p className="rounded-architectural bg-obsidian-elevated border border-glass-border px-3.5 py-2.5 font-mono text-xs text-ink-secondary break-words">
            {message}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-architectural bg-amber-glow px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-obsidian transition-colors hover:bg-amber-glow-hover cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry 3D View</span>
          </button>
          <button
            type="button"
            onClick={onOpenRooms}
            className="inline-flex items-center gap-2 rounded-architectural bg-novotel-teal-deep border border-glass-border-teal px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-ink-primary transition-colors hover:bg-novotel-teal cursor-pointer"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Browse Rooms &amp; Suites</span>
          </button>
        </div>
      </section>
    </div>
  );
}

interface SceneErrorBoundaryProps {
  children: ReactNode;
  onSceneError: (message: string) => void;
  onRetry: () => void;
  onOpenRooms: () => void;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error.message || 'WebGL rendering context could not be initialized.',
    };
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo): void {
    const message =
      error.message || 'WebGL rendering context could not be initialized.';
    this.props.onSceneError(message);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onRetry();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <WebGLFallbackCard
          message={
            this.state.errorMessage ??
            'WebGL rendering context could not be initialized.'
          }
          onRetry={this.handleReset}
          onOpenRooms={this.props.onOpenRooms}
        />
      );
    }

    return this.props.children;
  }
}

export function App() {
  const webglError = useHotelStore((s) => s.webglError);
  const setWebglError = useHotelStore((s) => s.setWebglError);
  const setSceneReady = useHotelStore((s) => s.setSceneReady);
  const setDrawerOpen = useHotelStore((s) => s.setDrawerOpen);

  const handleSceneError = (message: string) => {
    setWebglError(message);
    setSceneReady(true);
  };

  const handleRetryWebgl = () => {
    setWebglError(null);
  };

  const handleOpenRooms = () => {
    setDrawerOpen(true, 'rooms');
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-obsidian text-ink-primary">
      <SceneErrorBoundary
        onSceneError={handleSceneError}
        onRetry={handleRetryWebgl}
        onOpenRooms={handleOpenRooms}
      >
        {webglError ? (
          <WebGLFallbackCard
            message={webglError}
            onRetry={handleRetryWebgl}
            onOpenRooms={handleOpenRooms}
          />
        ) : (
          <Suspense fallback={<LoaderScreen />}>
            <WarsawCesiumScene />
          </Suspense>
        )}
      </SceneErrorBoundary>

      <HudOverlay />
      <RoomDrawer />
      <LoaderScreen />
    </div>
  );
}

export default App;
