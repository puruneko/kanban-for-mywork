<script lang="ts">
    type Props = { labels: string[] };
    const { labels }: Props = $props();
    let el: HTMLDivElement | null = $state(null);
    let overflow = $state(false);
    $effect(() => {
        if (!el) return;
        overflow = el.scrollWidth > el.clientWidth;
    });
</script>

{#if labels.length > 0}
    <div
        class="kanban-card-affiliation"
        class:is-overflow={overflow}
        title={labels.join(' / ')}
        bind:this={el}
    >
        {labels.join(' › ')}
    </div>
{/if}

<style>
    .kanban-card-affiliation {
        font-size: 0.66rem;
        color: var(--kanban-text-muted, #94a3b8);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        direction: ltr;
        text-align: left;
        margin-bottom: 2px;
    }

    .kanban-card-affiliation.is-overflow {
        direction: rtl;
        text-align: right;
        text-overflow: ellipsis;
    }
</style>
