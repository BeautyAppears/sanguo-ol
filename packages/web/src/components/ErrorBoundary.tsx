import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  errorMessage: string | null;
}

/** 全局异常边界：防止移动端任何运行时错误演变为无提示黑屏 */
export class ErrorBoundary extends Component<Props, State> {
  public state: State = { errorMessage: null };

  public static getDerivedStateFromError(error: Error): State {
    return { errorMessage: error?.message || '页面渲染出现未知异常' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  public render(): ReactNode {
    if (this.state.errorMessage) {
      return (
        <div className="app-min-h flex items-center justify-center bg-[#141923] p-5 text-[#f8f4ec]">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#c68b2c] bg-[#1e2636] p-5 shadow-2xl">
            <h2 className="font-title text-xl text-[#fde68a]">哎呀，界面开小差了</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#d4cbb8]">
              为了避免直接黑屏，系统已拦截本次异常：
            </p>
            <pre className="mt-2 max-h-32 overflow-auto rounded-lg bg-[#101520] p-2.5 text-xs text-rose-300">
              {this.state.errorMessage}
            </pre>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 rounded-xl bg-[#2a6f4e] py-2.5 text-sm font-bold text-white"
              >
                刷新重试
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ errorMessage: null });
                }}
                className="flex-1 rounded-xl border border-[#c68b2c]/60 bg-[#273145] py-2.5 text-sm font-bold text-[#f4d58d]"
              >
                尝试继续
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
