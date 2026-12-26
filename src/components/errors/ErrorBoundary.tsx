import React from 'react';
import { Button } from '@/components/ui/controls/elements';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { PixelScene } from '@/features/pixel-buddy';
import { reportClientError } from '@/shared/lib/telemetry';
import { captureBoundaryError } from '@/shared/lib/errorTracking';
import styles from './ErrorBoundary.module.css';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  variant?: 'page' | 'inline' | 'canvas';
  source?: string;
  title?: string;
  description?: string;
  /** Changing this key resets a previously caught error (e.g., on route navigation). */
  resetKey?: string | number;
  onRetry?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  prevResetKey?: string | number;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    prevResetKey: this.props.resetKey,
  };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    nextProps: ErrorBoundaryProps,
    prevState: ErrorBoundaryState,
  ): Partial<ErrorBoundaryState> | null {
    if (nextProps.resetKey !== prevState.prevResetKey) {
      return { hasError: false, prevResetKey: nextProps.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error): void {
    reportClientError('react_error_boundary', error, this.props.source);
    captureBoundaryError(error, this.props.source);
  }

  private handleReset = () => {
    this.setState({ hasError: false });
    this.props.onRetry?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const {
      variant = 'inline',
      title = variant === 'canvas'
        ? '3D view could not be rendered'
        : 'Something went wrong',
      description = variant === 'canvas'
        ? 'WebGL rendering failed or is unavailable on this browser. Try reloading the view or switching to the standard dashboard.'
        : 'An unexpected error prevented this view from rendering. You can try again or reload the page.',
    } = this.props;

    const shellClass =
      variant === 'page'
        ? styles.pageShell
        : variant === 'canvas'
          ? styles.canvasShell
          : styles.inlineShell;

    return (
      <div className={shellClass} role="alert" aria-live="assertive">
        <div className={styles.card}>
          {variant === 'page' ? (
            // A whole-page crash is one of the rare moments the mascot is for: see pixel-buddy/README.md.
            <PixelScene scene="serverError" scale={3} className={styles.scene} />
          ) : (
            <div className={styles.iconBadge} aria-hidden="true">
              <AlertTriangle size={20} />
            </div>
          )}
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.description}>{description}</p>
          <div className={styles.actions}>
            <Button type="primary" icon={<RotateCcw size={14} />} onClick={this.handleReset}>
              Try again
            </Button>
            <Button icon={<RefreshCw size={14} />} onClick={() => window.location.reload()}>
              Reload page
            </Button>
            {variant !== 'page' && (
              <Button onClick={() => { window.location.assign('/dashboard'); }}>
                Go to dashboard
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
