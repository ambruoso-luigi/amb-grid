import { AMB } from '../../dist-lib/index.js';

AMB.editors.checkbox();
AMB.editors.checkbox({ mouseToggleTarget: 'checkbox', checkedValue: 'Y', uncheckedValue: 'N', checkedKeys: ['y'] });
AMB.editors.checkbox({ mouseToggleTarget: 'cell' });
// @ts-expect-error Unsupported mouse target.
AMB.editors.checkbox({ mouseToggleTarget: 'other' });
// @ts-expect-error Boolean values are not mouse targets.
AMB.editors.checkbox({ mouseToggleTarget: true });
