import pathlib,sys,tempfile,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'dev'))
from check import check_served_clients

class ServedClientsTest(unittest.TestCase):
    def test_healthy_old_desk_cannot_pass_a_new_frontend_deploy(self):
        with tempfile.TemporaryDirectory() as root:
            code=pathlib.Path(root);p=code/'nex/dungeons/play.html';p.parent.mkdir(parents=True);p.write_text('new client')
            class OldShip:
                def request(self,path):return 200,b'old client'
            with self.assertRaisesRegex(RuntimeError,'Increment code/version.json'):
                check_served_clients(OldShip(),code)
            class NewShip:
                def request(self,path):
                    self.assert_path=path
                    return 200,b'new client'
            ship=NewShip();check_served_clients(ship,code);self.assertEqual(ship.assert_path,'/apps/dungeons/play.html')

if __name__=='__main__':unittest.main()
