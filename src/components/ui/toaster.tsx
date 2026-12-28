import { useToast } from "@/hooks/use-toast";
import { useLocale } from "@/i18n/LocaleContext";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/toast";

export function Toaster() {
  const { toasts } = useToast();
  const { t } = useLocale();

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props}>
            <div className="grid min-w-0 gap-1 pr-3 [overflow-wrap:anywhere]">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose aria-label={t("common.close")} />
          </Toast>
        );
      })}
      <ToastViewport role="region" aria-label={t("finish.notifications")} />
    </ToastProvider>
  );
}
