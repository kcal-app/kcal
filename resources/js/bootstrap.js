import _ from 'lodash';
import axios from 'axios';
import Alpine from 'alpinejs';
import searchView from './search-view';

window._ = _;
window.axios = axios;
window.axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';

window.Alpine = Alpine;
Alpine.data('searchView', searchView);
Alpine.start();
