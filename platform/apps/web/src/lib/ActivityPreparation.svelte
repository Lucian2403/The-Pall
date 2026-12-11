<script lang="ts">
 import ActivityFacts from './ActivityFacts.svelte';
 import {activityFrameArt,activitySecondaryFrameArt} from './ui-assets';
 import type {PreparationField,ActivityPreview} from './activity-presentation';
 import './pall-activity-reading.css';
 let {fields,preview,busy=false,onChange,onReview,onStart,
  preparationHeading='Preparation',previewHeading='Work preview',reviewLabel='Review',startLabel='Start Work'}:{
  fields:readonly PreparationField[];preview:ActivityPreview|null;busy?:boolean;
  onChange:(id:string,value:string)=>void;onReview?:()=>void;onStart?:()=>void;
  preparationHeading?:string;previewHeading?:string;reviewLabel?:string;startLabel?:string
 }=$props();
</script>
{#if fields.length||onReview}
 <section class="activity-preparation" aria-label={preparationHeading}>
  <h3 class="activity-subtitle">{preparationHeading}</h3>
  {#if fields.length}
   <div class="preparation-fields">
    {#each fields as field (field.id)}
     <label class="preparation-field"><span>{field.label}</span>
      <select value={field.value} disabled={busy} onchange={event=>onChange(field.id,event.currentTarget.value)}>
       {#each field.options as option (option.value)}<option value={option.value}>{option.label}</option>{/each}
      </select>
     </label>
    {/each}
   </div>
  {/if}
  {#if onReview}<button type="button" class="activity-action activity-review" style:--activity-secondary-frame-art={activitySecondaryFrameArt} disabled={busy} onclick={onReview}>{reviewLabel}</button>{/if}
 </section>
{/if}
{#if preview&&(preview.metrics.length||preview.warnings?.length)}
 <section class="activity-preview" aria-label={previewHeading}>
  <h3 class="activity-subtitle">{previewHeading}</h3>
  <ActivityFacts items={preview.metrics} layout="metrics"/>
  {#if preview.warnings?.length}<p class="activity-warning-copy">{preview.warnings.join(' ')}</p>{/if}
 </section>
{/if}
{#if onStart}<button type="button" class="activity-action activity-primary" style:--activity-frame-art={activityFrameArt} disabled={busy} onclick={onStart}>{startLabel}</button>{/if}
<style>
 .activity-preparation,.activity-preview{margin:0 0 16px;min-width:0}
 .preparation-fields{display:grid;gap:8px}
 .preparation-field{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:12px;align-items:center;font-weight:600;color:var(--activity-label-ink,#4d311c)}
 select{box-sizing:border-box;width:100%;min-width:0;min-height:44px;padding:7px 10px;border:1px solid #86613d;border-radius:4px;background:#f4e4c4;color:#28170c;font:500 18px/1.36 var(--pall-font-reading,Georgia,serif)}
 select:focus-visible{outline:2px solid #795021;outline-offset:2px}
  .activity-warning-copy{margin:8px 0 0;color:#51371f;font:italic 400 16px/1.45 var(--pall-font-reading,Georgia,serif)}
 @container activity-panel (max-width:340px){.preparation-field{grid-template-columns:1fr;gap:4px}}
</style>
