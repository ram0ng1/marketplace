import app from 'flarum/admin/app';
import MarketplaceAdminPage from './components/MarketplaceAdminPage';

app.initializers.add('ramon-marketplace', () => {
  app.registry.for('ramon-marketplace').registerPage(MarketplaceAdminPage);
});
