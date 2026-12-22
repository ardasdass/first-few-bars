const message = ref("");
const visible = ref(false);
let hideTimer = 0;

export function useToast() {
    function show(key: string): void {
        message.value = key;
        visible.value = true;
        window.clearTimeout(hideTimer);
        hideTimer = window.setTimeout(() => {
            visible.value = false;
        }, 2200);
    }

    return {
        message: readonly(message),
        visible: readonly(visible),
        show,
    };
}
