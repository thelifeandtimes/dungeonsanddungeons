#!/usr/bin/env python3
"""Save an owner cookie outside Git without putting a login code in argv/history."""
import argparse,getpass
from ship import selected
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--ship',required=True);a=p.parse_args()
s,_=selected(a.config,a.ship);s.login(getpass.getpass('Ship login code: '));print('Authenticated; private cookie file saved.')
