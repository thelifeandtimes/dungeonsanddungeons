import copy
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'dev'))
from storage_guard import allocated_bytes, select_members, violations, check


class StorageGuard(unittest.TestCase):
    def test_counts_allocation_once_and_never_follows_symlinks(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'data').write_bytes(b'a' * 8192)
            os.link(root / 'data', root / 'hardlink')
            (root / 'link').symlink_to('/srv/urbit/piers/livenet')
            expected = root.stat().st_blocks * 512 + (root / 'data').stat().st_blocks * 512
            expected += (root / 'link').lstat().st_blocks * 512
            self.assertEqual(sum(allocated_bytes([root, root / 'data']).values()), expected)

    def test_missing_root_fails_instead_of_undercounting(self):
        with self.assertRaises(FileNotFoundError):
            allocated_bytes(['/does-not-exist/dnd-storage-guard'])

    def test_failed_stop_remains_latched_and_is_retried(self):
        with tempfile.TemporaryDirectory() as tmp:
            state = Path(tmp) / 'status.json'
            config = {'state_file':str(state), 'stop_bytes':32_000_000_000}
            sample = {'allocated_bytes':33_000_000_000}
            with patch('storage_guard.inspect_project', return_value=(['docker'], [], ['verified'])), \
                 patch('storage_guard.measure', side_effect=lambda *_: dict(sample)), \
                 patch('storage_guard.stop_selected', side_effect=[RuntimeError('stop failed'), [{'stopped':True}]]) as stop, \
                 patch('builtins.print'):
                with self.assertRaisesRegex(RuntimeError, 'stop failed'):
                    check(config, True)
                self.assertTrue(json.loads(state.read_text())['latched'])
                self.assertEqual(check(config, True), 2)
                self.assertEqual(stop.call_count, 2)
                self.assertEqual(json.loads(state.read_text())['stop_results'], [{'stopped':True}])

    def test_stops_before_budget_and_detects_event_runaway(self):
        config = {'stop_bytes':32_000_000_000,'growth_watch_after':0,
                  'event_growth_bytes_per_minute':128_000_000}
        self.assertTrue(violations(config, {'allocated_bytes':33_000_000_000}, None))
        before = {'timestamp':100,'event_bytes':1000}
        sample = {'timestamp':130,'event_bytes':100_000_000,'allocated_bytes':2_000_000_000}
        self.assertTrue(violations(config, sample, before))
        sample['event_bytes'] = 100_000
        self.assertFalse(violations(config, sample, before))

    def test_refuses_foreign_or_changed_container_bindings(self):
        config={'project_id':'project-test','runner_id':'runner-test','members':{}}
        containers=[]
        prefix='org.urbit-runner.project.'
        for name in ('dnd-zod','dnd-nec','dnd-bud'):
            config['members'][name]={'runtime_id':name+'-runtime'}
            containers.append({'Id':name,'Config':{'Labels':{
                prefix+'project':'project-test',prefix+'runner':'runner-test',
                prefix+'instance':name,prefix+'runtime':name+'-runtime'}}})
        self.assertEqual(len(select_members(containers,config)),3)
        for field,value in (('project','another-project'),('instance','sarlev'),
                            ('runner','another-runner'),('runtime','another-pier')):
            changed=copy.deepcopy(containers)
            changed[0]['Config']['Labels'][prefix+field]=value
            with self.assertRaises(ValueError):select_members(changed,config)
        with self.assertRaises(ValueError):select_members(containers[:2],config)
        with self.assertRaises(ValueError):select_members(containers+containers[:1],config)


if __name__ == '__main__':
    unittest.main()
