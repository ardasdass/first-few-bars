<script setup lang="ts">
defineProps<{ title: string; wide?: boolean }>();

const open = defineModel<boolean>("open", { required: true });

const dialog = useTemplateRef<HTMLDialogElement>("dialog");

function sync(): void {
    const element = dialog.value;

    if (!element) {
        return;
    }

    if (open.value && !element.open) {
        element.showModal();
    } else if (!open.value && element.open) {
        element.close();
    }
}

function onClick(event: MouseEvent): void {
    if (event.target === dialog.value) {
        open.value = false;
    }
}

watch(open, sync, { flush: "post" });
onMounted(sync);
</script>

<template>
    <dialog ref="dialog" class="sheet" :class="{ wide }" @close="open = false" @click="onClick">
        <header>
            <h3>{{ title }}</h3>
            <button class="icon close" :aria-label="$t('common.close')" @click="open = false">
                <AppIcon name="close" />
            </button>
        </header>
        <div class="sheet-body">
            <slot />
        </div>
    </dialog>
</template>
