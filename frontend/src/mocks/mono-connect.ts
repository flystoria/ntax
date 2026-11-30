export interface ConnectOptions {
  key: string;
  onSuccess: (data: { code: string }) => void;
  onClose?: () => void;
  onLoad?: () => void;
  onEvent?: (eventName: string, data: any) => void;
  reference?: string;
}

class Connect {
  private options: ConnectOptions;

  constructor(options: ConnectOptions) {
    this.options = options;
    if (options.onLoad) {
      setTimeout(() => options.onLoad?.(), 100);
    }
  }

  setup() {
    console.log("Mono Connect setup initialized");
  }

  open() {
    console.log("Mono Connect open invoked");
    // Dispatch a custom event to show the UI overlay in our React App
    const event = new CustomEvent("open-mono-widget", {
      detail: {
        onSuccess: (code: string) => {
          this.options.onSuccess({ code });
        },
        onClose: () => {
          this.options.onClose?.();
        }
      }
    });
    window.dispatchEvent(event);
  }
}

export default Connect;
export { Connect };
