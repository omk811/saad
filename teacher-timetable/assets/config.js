/* الإعدادات المركزية لبوابة سعد الرقمية — الأستاذ خليل البلوشي */
'use strict';
window.SaadConfig = Object.freeze({
  VERSION: '20261204',
  API_URL: 'https://script.google.com/macros/s/AKfycbxaE54AYPy3XPTl7JUUw_nVEjA466BJqwZvwHfwPObBAxUuP_tfSZWgmbbne2xMsnxh/exec',
  get ATTENDANCE_URL() {
    return this.API_URL + '?action=attendance';
  },
  TIMETABLE_DATA_URL: 'assets/timetable-2026-11-29.json?v=20261204'
});
