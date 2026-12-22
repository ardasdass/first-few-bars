<script setup lang="ts">
import type { IconName } from "~/types/game";

defineProps<{ name: IconName }>();
</script>

<template>
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <template v-if="name === 'help'">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.9" />
            <circle cx="12" cy="17.3" r=".6" class="fill" />
        </template>
        <template v-else-if="name === 'grid'">
            <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </template>
        <path v-else-if="name === 'stats'" d="M5 20V11M12 20V4M19 20v-6" />
        <template v-else-if="name === 'sliders'">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2.2" />
            <circle cx="10" cy="17" r="2.2" />
        </template>
        <path v-else-if="name === 'close' || name === 'x'" d="M7 7l10 10M17 7 7 17" />
        <template v-else-if="name === 'search'">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" />
        </template>
        <path v-else-if="name === 'play'" d="M8 5.5v13l10.5-6.5z" />
        <rect v-else-if="name === 'stop'" x="7" y="7" width="10" height="10" rx="1.5" />
        <path v-else-if="name === 'pause'" d="M8 6h3v12H8zM13 6h3v12h-3z" />
        <path v-else-if="name === 'check'" d="m5 12.5 4.5 4.5L19 7.5" />
        <path v-else-if="name === 'skip'" d="M6 6l7 6-7 6zM17 6v12" />
        <path v-else-if="name === 'chevron'" d="m7 10 5 5 5-5" />
    </svg>
</template>
