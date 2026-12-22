<script setup lang="ts">
const { locale, locales, setLocale } = useI18n();
</script>

<template>
    <div class="lang" role="group" :aria-label="$t('header.language')">
        <button
        v-for="item in locales"
        :key="item.code"
        :class="{ on: item.code === locale }"
        :lang="item.code"
        :aria-label="item.name"
        :aria-pressed="item.code === locale"
        :title="item.name"
        @click="setLocale(item.code)" >
            {{ item.code.toUpperCase() }}
        </button>
    </div>
</template>
