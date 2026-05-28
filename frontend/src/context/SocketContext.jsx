import React, { createContext, useEffect, useState, useContext } from 'react';
import { io } from 'socket.io-client';
import { AuthContext } from './AuthContext';

export const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    if (user) {
      // Connect to backend WebSocket server
      const newSocket = io('http://localhost:5000', {
        transports: ['websocket'],
      });

      setSocket(newSocket);

      console.log('🔌 WebSocket connecting...');

      // Cleanup on unmount or logout
      return () => {
        newSocket.disconnect();
        console.log('🔌 WebSocket disconnected');
      };
    } else {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
    }
  }, [user]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};
