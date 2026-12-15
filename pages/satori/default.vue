<script lang="ts" setup>
useHead({
  title: 'Unlighthouse preview example',
  titleTemplate: '%s %separator %siteName',
  templateParams: {
    separator: '-',
    siteName: 'Harlan Wilton'
  }
})
</script>
<template>
  <div>
    <div>
      Default example with options
    </div>
    <OgImage />
  </div>
  </template>
