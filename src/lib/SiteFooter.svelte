<script lang="ts">
  import { useI18n } from './i18n-context'
  const { t, localPath } = useI18n()
</script>

<footer class="site-footer">
  <a href={localPath("/about")}>{t('about')}</a>
  <a href={localPath("/worksheets")}>{t('worksheets')}</a>
  <span>Crafted by <a href="https://github.com/jx06t">jx06t</a></span>
</footer>
