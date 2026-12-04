import "./SignIn.css"
import "../Auth.css"
import { useNavigate } from "react-router";
import {type FormEvent, useEffect, useRef, useState} from "react";
import {loginAPI} from "../../../services/authService.ts";
import {listenLogin, setPass} from "../../../services/websocketService.ts";
import {useAppDispatch} from "../../../store/store.ts";
import {setAuth} from "../../../store/slices/authSlice.ts";
export default function SignIn(){
    const [username, setUsername] = useState("");
    const [password, setPassword]= useState("");
    const [loginError, setLoginError]= useState("");
    const sendUser = useRef("");
    const dispatch = useAppDispatch();
    let navigate = useNavigate();

    useEffect(() => {
        listenLogin(res =>{
            if(!sendUser.current) return;
            if(res.status =="success"){
                const code = res.data?.RE_LOGIN_CODE;
                if(!code){
                    console.log("Không trả RE_LOGIN_CODE");
                    sendUser.current="";
                    return;
                }
                if(code){
                    localStorage.setItem("username", sendUser.current);
                    localStorage.setItem("RE_LOGIN_CODE", code);
                    dispatch(setAuth());
                }
                sendUser.current = "";
                console.log("Điều hướng chat từ SignIn");
                navigate("/chat");
            } else {
                setLoginError(res.mes ?? "Dang nhap that bai");
                sendUser.current="";
                console.log("Dang nhap that bai");
            }
        });
    }, [navigate]);
    function handleLogin(event:FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const us=username.trim();
        if(!us||!password){
            setLoginError("Vui lòng nhập tên đăng nhập và mật khẩu")
            return;
        }
        setLoginError("");
        sendUser.current = us;
        setPass(true);
        const send = loginAPI(us, password);
        if(!send){
            setPass(false);
            sendUser.current = "";
            setLoginError("WebSocket chua san sang")
        }
    }

    return (
        <>
            <div className="auth">
                <div className="title">
                    <h1 className="nameTitle">APP CHAT</h1>
                </div>
                <form onSubmit={handleLogin}>
                <div className="divInput">
                    <input className="inputAuth" type="text" value={username} onChange={(e)=>setUsername(e.target.value)} placeholder="Nhập username" required/>
                    <input className="inputAuth" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nhập mật khẩu" required/>
                    <button className="btnAuth" id="signIn">Đăng nhập</button>
                </div>
                </form>
                <div className="divBtn">
                    <button className="btnAuth" id="signUp" onClick={() => navigate('/signUp') }>Tạo tài khoản mới</button>
                </div>
                {loginError && <p>{loginError}</p>}
            </div>
        </>
    )
}