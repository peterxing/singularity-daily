// Starts the game on the page's #clash element.
import { mount } from './main.js';

const el = document.getElementById('clash');
if (el) window.clash = mount(el);
