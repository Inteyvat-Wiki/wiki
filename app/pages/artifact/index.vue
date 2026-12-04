<template>
    <AvatarDirectoryLayout v-model:search="search" :loading="loading" :failed="failed" :empty="!show_artifact_list.length">
        <AvatarDirectoryGrid :items="show_artifact_list" base-path="/artifact" v-slot="{ item: artifact }">
            <avatar-display-card :title="artifact.name" :icon="artifact.icon" :border_star="Math.max(...artifact.stars)" />
        </AvatarDirectoryGrid>
    </AvatarDirectoryLayout>
</template>

<script setup lang="ts">
const { locale } = useI18n();
const { search, matches } = useDirectoryQuery(useRoute(), useRouter());
const { items: artifacts, loading, failed } = useDirectoryPages(() => getArtifacts(), [locale]);

const show_artifact_list = computed(() => artifacts.value.filter(artifact => artifact.show && matches.value(artifact.name)));
</script>
