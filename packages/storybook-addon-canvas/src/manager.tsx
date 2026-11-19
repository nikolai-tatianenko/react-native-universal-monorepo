// Storybook's manager bundler uses the classic JSX runtime: React must be in scope.
import React from 'react';
import { addons, types } from 'storybook/manager-api';
import { CanvasBoard } from './CanvasBoard';
import { ADDON_ID, TAB_ID, VIEW_MODE } from './constants';

addons.register(ADDON_ID, () => {
  addons.add(TAB_ID, {
    type: types.TAB,
    title: 'Canvas board',
    route: ({ storyId }) => `/${VIEW_MODE}/${storyId}`,
    match: ({ viewMode }) => viewMode === VIEW_MODE,
    render: ({ active }) => (active ? <CanvasBoard /> : null),
  });
});
