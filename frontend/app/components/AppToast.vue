<script setup lang="ts">
const { message, visible } = useToast();
</script>

<template>
    <div class="toast" :class="{ show: visible }" role="status" aria-live="polite">{{ message ? $t(message) : "" }}</div>
</template>
