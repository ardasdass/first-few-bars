<script setup lang="ts">
const props = defineProps<{ cover: string | null }>();

const lastCover = ref<string | null>(null);

watch(() => props.cover, cover => {
    if (cover) {
        lastCover.value = cover;
    }
}, { immediate: true });

const artStyle = computed(() => (lastCover.value ? { backgroundImage: `url("${lastCover.value.replace(/"/g, "%22")}")` } : undefined));
</script>

<template>
    <div class="ambient" aria-hidden="true">
        <div class="ambient-art" :class="{ on: !!cover }" :style="artStyle" />
    </div>
</template>
