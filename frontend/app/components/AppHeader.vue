<script setup lang="ts">
import type { DialogName, IconName } from "~/types/game";

defineProps<{ playable: boolean }>();

const emit = defineEmits<{ open: [name: DialogName] }>();

const actions: Array<{ dialog: DialogName; icon: IconName }> = [
    { dialog: "help", icon: "help" },
    { dialog: "collection", icon: "grid" },
    { dialog: "stats", icon: "stats" },
    { dialog: "settings", icon: "sliders" },
];
</script>

<template>
    <header class="top">
        <NuxtLink to="/" class="logo" :aria-label="APP_NAME">first few<br>bars</NuxtLink>
        <div class="actions">
            <LangSwitch />
            <button
            v-for="action in actions"
            :key="action.dialog"
            class="icon"
            :disabled="!playable && action.dialog !== 'help'"
            :aria-label="$t(`header.${action.dialog}`)"
            :title="$t(`header.${action.dialog}`)"
            @click="emit('open', action.dialog)">
                <AppIcon :name="action.icon" />
            </button>
        </div>
    </header>
</template>
